package com.alifares.brawlai

import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Page = Color(0xFF10131B)
private val Panel = Color(0xFF1B2130)
private val Accent = Color(0xFFFFC857)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { BrawlAiApp() }
    }
}

@Composable
fun BrawlAiApp() {
    var selected by remember { mutableStateOf("الرئيسية") }
    val tabs = listOf("الرئيسية", "المساعد المباشر", "الخرائط", "التحليل")

    MaterialTheme(colorScheme = darkColorScheme(
        primary = Accent,
        background = Page,
        surface = Panel,
        onBackground = Color.White,
        onSurface = Color.White
    )) {
        Scaffold(
            containerColor = Page,
            bottomBar = {
                NavigationBar(containerColor = Panel) {
                    tabs.forEach { tab ->
                        NavigationBarItem(
                            selected = selected == tab,
                            onClick = { selected = tab },
                            icon = { Text(when (tab) { "الرئيسية" -> "⌂"; "المساعد المباشر" -> "◉"; "الخرائط" -> "▦"; else -> "⌕" }, fontSize = 20.sp) },
                            label = { Text(tab, fontSize = 10.sp) }
                        )
                    }
                }
            }
        ) { padding ->
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding).padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                item {
                    Text("BRAWL AI", color = Accent, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                    Text(selected, color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.ExtraBold)
                    Text("مساعدك الذكي لتحليل Brawl Stars", color = Color.LightGray)
                }
                when (selected) {
                    "الرئيسية" -> {
                        item { InfoCard("مرحبًا بك", "مساعد ذكي لاختيار أفضل شخصية وتحليل الخريطة والتشكيلة.") }
                        item { InfoCard("المساعد المباشر", "شغّل النافذة العائمة أثناء اللعب واسمح بمشاركة الشاشة من هاتفك.") }
                        item { InfoCard("حالة المشروع", "تم تجهيز التقاط الشاشة وإرسال اللقطات إلى محرك الرؤية عبر Cloudflare؛ يلزم نشر Worker واختباره.") }
                    }
                    "المساعد المباشر" -> {
                        item { LiveAssistantCard() }
                    }
                    "الخرائط" -> {
                        item { InfoCard("تحليل الخرائط", "سيكتشف Brawl AI الخريطة ونمط اللعب من الشاشة، ثم يقترح الشخصيات المناسبة.") }
                    }
                    else -> {
                        item { InfoCard("التحليل الذكي", "المرحلة التالية ستضيف التعرف على الخريطة والشخصيات وتحليل التشكيل.") }
                        item { InfoCard("الخصوصية", "لن يبدأ التقاط الشاشة إلا بعد موافقتك من نافذة Android الرسمية. يمكنك الإيقاف من النافذة العائمة.") }
                    }
                }
            }
        }
    }
}

@Composable
private fun LiveAssistantCard() {
    val context = LocalContext.current
    var message by remember { mutableStateOf("لم يبدأ المساعد بعد.") }

    val captureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val data = result.data
        if (result.resultCode == android.app.Activity.RESULT_OK && data != null) {
            val serviceIntent = Intent(context, ScreenCaptureService::class.java).apply {
                putExtra(ScreenCaptureService.EXTRA_RESULT_CODE, result.resultCode)
                putExtra(ScreenCaptureService.EXTRA_RESULT_DATA, data)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent)
            } else {
                context.startService(serviceIntent)
            }
            message = "تم منح الإذن. يجب أن تظهر نافذة Brawl AI العائمة."
        } else {
            message = "لم تمنح إذن مشاركة الشاشة."
        }
    }

    Card(
        colors = CardDefaults.cardColors(containerColor = Panel),
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text("المساعد المباشر", color = Accent, fontWeight = FontWeight.Bold, fontSize = 19.sp)
            Text(
                "1. اسمح بالظهور فوق التطبيقات.\n2. اضغط بدء مشاركة الشاشة ووافق على رسالة Android.\n3. افتح Brawl Stars وستظهر نافذة المساعد فوق اللعبة.",
                color = Color.White,
                lineHeight = 23.sp
            )
            Button(
                onClick = {
                    if (!Settings.canDrawOverlays(context)) {
                        val settingsIntent = Intent(
                            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                            Uri.parse("package:${context.packageName}")
                        )
                        context.startActivity(settingsIntent)
                        message = "فعّل السماح بالظهور فوق التطبيقات، ثم ارجع واضغط الزر مرة أخرى."
                    } else {
                        val manager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                        captureLauncher.launch(manager.createScreenCaptureIntent())
                    }
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(if (Settings.canDrawOverlays(context)) "بدء مشاركة الشاشة" else "السماح بالنافذة العائمة")
            }
            Text(message, color = Color(0xFFB9C4D8), fontSize = 13.sp)
            Text(
                "ملاحظة: يتطلب التحليل الفعلي نشر كود Cloudflare Worker الموجود في مجلد cloudflare بالمستودع. قد لا يتعرف النموذج على كل الخرائط أو الشخصيات بدقة، وسيصرّح عند عدم وضوح الصورة.",
                color = Color(0xFFFFD98A),
                fontSize = 12.sp,
                lineHeight = 18.sp
            )
        }
    }
}

@Composable
private fun InfoCard(title: String, body: String) {
    Card(
        colors = CardDefaults.cardColors(containerColor = Panel),
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(title, color = Accent, fontWeight = FontWeight.Bold, fontSize = 17.sp)
            Text(body, color = Color.White, lineHeight = 21.sp)
        }
    }
}
