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
                        item { BrawlerAdvisorScreen() }
                    }
                    else -> {
                        item { BrawlerAdvisorScreen() }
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

@Composable
private fun BrawlerAdvisorScreen() {
    val modes = listOf("Gem Grab", "Brawl Ball", "Heist", "Hot Zone", "Knockout", "Bounty")
    val maps = listOf("مفتوحة", "جدران كثيرة", "شجيرات كثيرة", "متوازنة")
    val names = listOf("Piper", "Belle", "Brock", "Nita", "Bull", "Jacky", "Emz", "Gene", "Max", "Crow", "Spike", "Colt")
    val roles = listOf("قنّاص", "قنّاص", "قنّاص", "مقاتل", "دبابة", "دبابة", "تحكم", "دعم/تحكم", "دعم/سرعة", "إزعاج", "ضرر/تحكم", "ضرر بعيد")
    val notes = listOf("مدى بعيد؛ تحتاج مساحة رؤية واضحة.", "ضغط من مسافة والتحكم في الممرات.", "مدى بعيد وقدرة على فتح الجدران.", "ضغط متوسط وحماية المساحة.", "اقتحام قوي في المسافات القريبة.", "تستفيد من الجدران والمساحات الضيقة.", "تمنع الاقتراب وتسيطر على المساحة.", "دعم الفريق وسحب الخصم عند توفر الفرصة.", "سرعة الفريق مفيدة في الأهداف المتحركة.", "إضعاف الخصوم وإبقاؤهم تحت الضغط.", "ضرر قوي وإغلاق مناطق الحركة.", "ضرر مرتفع إذا كانت خطوط التصويب واضحة.")
    val open = listOf(5,5,5,2,1,1,2,4,3,4,3,5)
    val walls = listOf(1,2,3,4,5,5,4,3,3,2,4,2)
    val bushes = listOf(1,1,2,3,4,3,2,2,3,3,3,2)
    var mode by remember { mutableStateOf(modes[0]) }
    var mapStyle by remember { mutableStateOf(maps[3]) }
    var chosen by remember { mutableStateOf(setOf<String>()) }
    var modeOpen by remember { mutableStateOf(false) }
    var mapOpen by remember { mutableStateOf(false) }
    val ranked = names.indices.map { i ->
        val mapScore = when (mapStyle) {
            "مفتوحة" -> open[i]
            "جدران كثيرة" -> walls[i]
            "شجيرات كثيرة" -> bushes[i]
            else -> (open[i] + walls[i] + bushes[i]) / 3
        }
        val modeScore = when (mode) {
            "Heist" -> if (i in listOf(2,4,5,11)) 5 else 3
            "Hot Zone" -> if (i in listOf(6,7,8,10)) 5 else 3
            "Knockout", "Bounty" -> if (i in listOf(0,1,2,11)) 5 else 3
            "Brawl Ball" -> if (i in listOf(4,5,8,3)) 5 else 3
            else -> if (i in listOf(6,7,9,10)) 5 else 3
        }
        Triple(i, mapScore + modeScore, mapScore to modeScore)
    }.filter { names[it.first] !in chosen }.sortedByDescending { it.second }.take(4)
    Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("مستشار اختيار الشخصيات", color = Accent, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            Text("حدد النمط وطبيعة الخريطة، ثم أضف شخصيات فريقك لاستبعادها من الترشيحات.", color = Color.LightGray, fontSize = 13.sp)
            Box {
                OutlinedButton(onClick = { modeOpen = true }, modifier = Modifier.fillMaxWidth()) { Text("النمط: " + mode) }
                DropdownMenu(expanded = modeOpen, onDismissRequest = { modeOpen = false }) {
                    modes.forEach { option -> DropdownMenuItem(text = { Text(option) }, onClick = { mode = option; modeOpen = false }) }
                }
            }
            Box {
                OutlinedButton(onClick = { mapOpen = true }, modifier = Modifier.fillMaxWidth()) { Text("طبيعة الخريطة: " + mapStyle) }
                DropdownMenu(expanded = mapOpen, onDismissRequest = { mapOpen = false }) {
                    maps.forEach { option -> DropdownMenuItem(text = { Text(option) }, onClick = { mapStyle = option; mapOpen = false }) }
                }
            }
            Text("شخصيات فريقك", color = Color.White, fontWeight = FontWeight.Bold)
            names.forEachIndexed { i, name ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = name in chosen, onCheckedChange = { checked ->
                        chosen = if (checked) chosen + name else chosen - name
                    })
                    Column {
                        Text(name, color = Color.White, fontWeight = FontWeight.SemiBold)
                        Text(roles[i], color = Color.LightGray, fontSize = 12.sp)
                    }
                }
            }
            Divider(color = Color(0xFF394254))
            Text("الترشيحات", color = Accent, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            ranked.forEachIndexed { rank, entry ->
                val i = entry.first
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF252E40)), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(12.dp)) {
                        Text((rank + 1).toString() + ". " + names[i] + " • " + roles[i], color = Color.White, fontWeight = FontWeight.Bold)
                        Text(notes[i], color = Color(0xFFD3D9E5), fontSize = 13.sp)
                        Text("ملاءمة الخريطة: " + entry.third.first + "/5  |  ملاءمة النمط: " + entry.third.second + "/5", color = Accent, fontSize = 12.sp)
                    }
                }
            }
            Text("مهم: هذه نسخة أولية تعتمد على تقييمات أدوار عامة وليست بيانات ميتا مباشرة أو ضمانًا للفوز. لا تمثل القائمة كل شخصيات اللعبة.", color = Color(0xFFFFD98A), fontSize = 12.sp, lineHeight = 18.sp)
            OutlinedButton(onClick = { chosen = emptySet(); mode = modes[0]; mapStyle = maps[3] }, modifier = Modifier.fillMaxWidth()) { Text("إعادة ضبط") }
        }
    }
}
