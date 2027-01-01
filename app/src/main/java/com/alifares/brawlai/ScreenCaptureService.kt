package com.alifares.brawlai

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.util.DisplayMetrics
import android.util.Base64
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.webkit.WebView
import android.webkit.WebViewClient
import android.view.View
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class ScreenCaptureService : Service() {
    private var projection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var overlayView: LinearLayout? = null
    private var statusView: TextView? = null
    private var draftsWebView: WebView? = null
    private var windowManager: WindowManager? = null
    private val worker = Executors.newSingleThreadExecutor()
    private val busy = AtomicBoolean(false)
    private val forceNextAnalysis = AtomicBoolean(false)
    private val mainHandler = Handler(Looper.getMainLooper())
    private var lastAnalysisAt = 0L

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        val resultCode = intent?.getIntExtra(EXTRA_RESULT_CODE, 0) ?: 0
        val resultData = if (Build.VERSION.SDK_INT >= 33) {
            intent?.getParcelableExtra(EXTRA_RESULT_DATA, Intent::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent?.getParcelableExtra(EXTRA_RESULT_DATA)
        }
        if (resultData == null) {
            stopSelf()
            return START_NOT_STICKY
        }
        startAsForeground()
        showOverlay()
        startCapture(resultCode, resultData)
        return START_NOT_STICKY
    }

    private fun startAsForeground() {
        val manager = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "Brawl AI screen assistant", NotificationManager.IMPORTANCE_LOW)
            )
        }
        val notification: Notification = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
                .setContentTitle("Brawl AI يعمل")
                .setContentText("تحليل لقطات اللعبة عند توفرها.")
                .setSmallIcon(android.R.drawable.ic_menu_view)
                .setOngoing(true).build()
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
                .setContentTitle("Brawl AI يعمل")
                .setContentText("تحليل لقطات اللعبة عند توفرها.")
                .setSmallIcon(android.R.drawable.ic_menu_view)
                .setOngoing(true).build()
        }
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        } else startForeground(NOTIFICATION_ID, notification)
    }

    private fun startCapture(resultCode: Int, resultData: Intent) {
        val manager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        projection = manager.getMediaProjection(resultCode, resultData)
        val metrics = DisplayMetrics()
        @Suppress("DEPRECATION")
        (getSystemService(Context.WINDOW_SERVICE) as WindowManager).defaultDisplay.getRealMetrics(metrics)
        val width = metrics.widthPixels.coerceAtLeast(1)
        val height = metrics.heightPixels.coerceAtLeast(1)
        imageReader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 2)
        imageReader?.setOnImageAvailableListener({ reader ->
            val image = reader.acquireLatestImage() ?: return@setOnImageAvailableListener
            val now = SystemClock.elapsedRealtime()
            if ((forceNextAnalysis.getAndSet(false) || now - lastAnalysisAt >= ANALYSIS_INTERVAL_MS) && busy.compareAndSet(false, true)) {
                lastAnalysisAt = now
                worker.execute {
                    var jpeg: ByteArray? = null
                    try {
                        updateStatus("جارٍ تجهيز لقطة الشاشة…")
                        jpeg = imageToJpeg(image)
                    } catch (e: Exception) {
                        updateStatus("تعذر تجهيز الصورة: ${e.message ?: "خطأ غير معروف"}")
                    } finally {
                        // Release the ImageReader buffer immediately after copying pixels.
                        // Never keep an Image open while waiting for the network response.
                        image.close()
                    }

                    try {
                        if (jpeg != null) {
                            updateStatus("تم تجهيز الصورة؛ جارٍ إرسالها للتحليل…")
                            sendForAnalysis(jpeg)
                        } else {
                            updateStatus("تعذر تجهيز صورة الشاشة. حاول التحليل مرة أخرى.")
                        }
                    } catch (e: Exception) {
                        updateStatus("تعذر التحليل: ${e.message ?: "خطأ اتصال"}")
                    } finally {
                        busy.set(false)
                    }
                }
            } else image.close()
        }, null)
        projection?.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() { stopSelf() }
        }, null)
        virtualDisplay = projection?.createVirtualDisplay(
            "BrawlAI-Screen", width, height, metrics.densityDpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, imageReader?.surface, null, null
        )
    }

    private fun imageToJpeg(image: Image): ByteArray? {
        val plane = image.planes.firstOrNull() ?: return null
        val pixelStride = plane.pixelStride
        val rowStride = plane.rowStride
        val paddedWidth = image.width + (rowStride - pixelStride * image.width) / pixelStride
        val padded = Bitmap.createBitmap(paddedWidth, image.height, Bitmap.Config.ARGB_8888)
        val buffer = plane.buffer
        buffer.rewind()
        padded.copyPixelsFromBuffer(buffer)
        // Crop row-stride padding first. Screen coordinates must be applied to the
        // real display-sized bitmap, never to the wider padded allocation.
        val cropped = Bitmap.createBitmap(padded, 0, 0, image.width, image.height)
        padded.recycle()

        // Hide only the visible assistant panel, clipping its bounds to the screenshot.
        // If the panel is outside the captured frame, leave the game image untouched.
        overlayView?.let { panel ->
            val location = IntArray(2)
            panel.getLocationOnScreen(location)
            val left = location[0].coerceIn(0, cropped.width)
            val top = location[1].coerceIn(0, cropped.height)
            val right = (location[0] + panel.width).coerceIn(0, cropped.width)
            val bottom = (location[1] + panel.height).coerceIn(0, cropped.height)
            if (right > left && bottom > top) {
                Canvas(cropped).drawRect(
                    left.toFloat(), top.toFloat(), right.toFloat(), bottom.toFloat(),
                    Paint().apply {
                        color = 0xFF202633.toInt()
                        style = Paint.Style.FILL
                    }
                )
            }
        }
        val targetWidth = 1024
        val scaled = if (cropped.width > targetWidth) {
            val targetHeight = (cropped.height * targetWidth.toFloat() / cropped.width).toInt().coerceAtLeast(1)
            Bitmap.createScaledBitmap(cropped, targetWidth, targetHeight, true).also { cropped.recycle() }
        } else cropped
        val output = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 82, output)
        scaled.recycle()
        return output.toByteArray()
    }

    private fun sendForAnalysis(jpeg: ByteArray) {
        updateStatus("وصلت الصورة إلى Brawl AI؛ جارٍ انتظار النتيجة…")
        val connection = (URL("$WORKER_URL/analyze").openConnection() as HttpURLConnection)
        try {
            connection.requestMethod = "POST"
            connection.connectTimeout = 20000
            connection.readTimeout = 45000
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            val payload = JSONObject().put("image", "data:image/jpeg;base64," + Base64.encodeToString(jpeg, Base64.NO_WRAP))
            connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val body = stream?.bufferedReader()?.use { it.readText() } ?: "{}"
            if (code !in 200..299) {
                updateStatus("الخادم رد بالرمز $code: ${body.take(180)}")
                return
            }
            val json = JSONObject(body)
            val result = json.optString("analysis", json.optString("result", "لم تصل نتيجة واضحة."))
            updateStatus(cleanArabicText(result))
        } finally {
            connection.disconnect()
        }
    }

    private fun cleanArabicText(raw: String): String {
        return raw.replace("**", "").lines().map { it.trim().replace(Regex("^[*•-]+\\s*"), "") }.filter { it.isNotBlank() }.joinToString("\n")
    }

    private fun updateStatus(message: String) {
        mainHandler.post { statusView?.text = message }
    }

    private fun showOverlay() {
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(10, 10, 10, 10)
            setBackgroundColor(0xF2171D2A.toInt())
        }
        val title = TextView(this).apply {
            text = "SLESDRAFTS  •  BRAWL AI"
            textSize = 13f
            setTextColor(0xFFFFC857.toInt())
            setPadding(0, 0, 0, 6)
        }
        val draftsView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.loadsImagesAutomatically = true
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            webViewClient = WebViewClient()
            setBackgroundColor(0xFFFFFFFF.toInt())
            loadUrl("https://slesdrafts.com/m")
        }
        draftsWebView = draftsView
        statusView = TextView(this).apply {
            text = "المساعد جاهز • تحليل كل 30 ثانية"
            textSize = 13f
            maxLines = 18
            setTextColor(0xFFFFFFFF.toInt())
            setLineSpacing(3f, 1.08f)
            setPadding(0, 0, 0, 10)
        }
        val controls = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val siteButton = Button(this).apply {
            text = "إخفاء الموقع"; textSize = 10f
            setOnClickListener {
                val visible = draftsWebView?.visibility == View.VISIBLE
                draftsWebView?.visibility = if (visible) View.GONE else View.VISIBLE
                text = if (visible) "إظهار الموقع" else "إخفاء الموقع"
            }
        }
        val analyzeButton = Button(this).apply {
            text = "حلّل الآن"; textSize = 11f
            setOnClickListener { forceNextAnalysis.set(true); updateStatus("سيتم تحليل أحدث لقطة الآن…") }
        }
        val toggleButton = Button(this).apply {
            text = "إخفاء النص"; textSize = 11f
            setOnClickListener {
                val visible = statusView?.visibility == android.view.View.VISIBLE
                statusView?.visibility = if (visible) android.view.View.GONE else android.view.View.VISIBLE
                text = if (visible) "إظهار النص" else "إخفاء النص"
            }
        }
        val stopButton = Button(this).apply { text = "إيقاف"; textSize = 11f; setOnClickListener { stopSelf() } }
        controls.addView(siteButton, LinearLayout.LayoutParams(0, -2, 1f))
        controls.addView(toggleButton, LinearLayout.LayoutParams(0, -2, 1f))
        controls.addView(stopButton, LinearLayout.LayoutParams(0, -2, 1f))
        panel.addView(title)
        panel.addView(draftsView, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            (resources.displayMetrics.heightPixels * 0.58f).toInt()
        ))
        panel.addView(statusView)
        panel.addView(controls)
        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }
        val params = WindowManager.LayoutParams(
            (resources.displayMetrics.widthPixels * 0.48f).toInt(),
            (resources.displayMetrics.heightPixels * 0.72f).toInt(),
            type, WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply { gravity = Gravity.TOP or Gravity.START; x = 0; y = 110 }
        var startX = 0f
        var startY = 0f
        var initialX = 0
        var initialY = 0
        title.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    startX = event.rawX; startY = event.rawY; initialX = params.x; initialY = params.y; true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = initialX - (event.rawX - startX).toInt()
                    params.y = initialY + (event.rawY - startY).toInt()
                    windowManager?.updateViewLayout(panel, params); true
                }
                else -> false
            }
        }
        overlayView = panel
        windowManager?.addView(panel, params)
    }

    override fun onDestroy() {
        try { overlayView?.let { windowManager?.removeView(it) } } catch (_: Exception) {}
        overlayView = null
        statusView = null
        draftsWebView?.apply {
            stopLoading()
            loadUrl("about:blank")
            destroy()
        }
        draftsWebView = null
        virtualDisplay?.release()
        virtualDisplay = null
        imageReader?.close()
        imageReader = null
        projection?.stop()
        projection = null
        worker.shutdownNow()
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        const val EXTRA_RESULT_CODE = "capture_result_code"
        const val EXTRA_RESULT_DATA = "capture_result_data"
        const val ACTION_STOP = "com.alifares.brawlai.STOP_CAPTURE"
        private const val CHANNEL_ID = "brawl_ai_capture"
        private const val NOTIFICATION_ID = 2401
        private const val ANALYSIS_INTERVAL_MS = 30000L
        private const val WORKER_URL = "https://steep-butterfly-6ec1.af01125283978.workers.dev"
    }
}
