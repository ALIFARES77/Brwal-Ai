package com.alifares.brawlai

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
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
    val tabs = listOf("الرئيسية", "حسابي", "الخرائط", "التحليل")
    MaterialTheme(colorScheme = darkColorScheme(
        primary = Accent, background = Page, surface = Panel,
        onBackground = Color.White, onSurface = Color.White
    )) {
        Scaffold(
            containerColor = Page,
            bottomBar = {
                NavigationBar(containerColor = Panel) {
                    tabs.forEach { tab ->
                        NavigationBarItem(
                            selected = selected == tab,
                            onClick = { selected = tab },
                            icon = {},
                            label = { Text(tab, fontSize = 11.sp) }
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
                    Text(selected, color = Color.White, fontSize = 29.sp, fontWeight = FontWeight.ExtraBold)
                    Text("مساعدك لتحليل Brawl Stars", color = Color.LightGray)
                }
                when (selected) {
                    "الرئيسية" -> {
                        item { InfoCard("مرحبًا بك", "ابدأ بتحليل حسابك وتحسين اختياراتك داخل اللعبة.") }
                        item { InfoCard("تحليل الخرائط", "اختر الخريطة ونمط اللعب للحصول على توصيات مناسبة. (قيد التطوير)") }
                        item { InfoCard("التشكيلات", "مقارنة الشخصيات وبناء فريق متوازن. (قيد التطوير)") }
                    }
                    "حسابي" -> {
                        item { InfoCard("Player Tag", "#Q2GCC0VRU2") }
                        item { StatCard("3v3 Wins", "10,995") }
                        item { StatCard("Showdown Wins", "3,749") }
                        item { StatCard("Win Streak", "19") }
                        item { Text("هذه أرقام من لقطة شاشة سابقة وليست بيانات مباشرة.", color = Color.LightGray, fontSize = 12.sp) }
                    }
                    "الخرائط" -> {
                        item { InfoCard("خرائط Brawl Stars", "سيتم إضافة بيانات الخرائط وتوصيات الشخصيات بعد ربط مصدر بيانات موثوق.") }
                    }
                    else -> {
                        item { InfoCard("التحليل الذكي", "التحليل المباشر أثناء اللعب سيحتاج مشاركة الشاشة بموافقتك. لا يعمل التطبيق حاليًا في الخلفية لقراءة اللعبة.") }
                        item { InfoCard("حالة الاتصال", "لم يتم ربط Brawl Stars API بعد. لا تضع مفتاح API داخل التطبيق.") }
                    }
                }
            }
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
private fun StatCard(title: String, value: String) {
    Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(16.dp)) {
        Row(
            Modifier.fillMaxWidth().padding(18.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(title, color = Color.LightGray)
            Text(value, color = Accent, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        }
    }
}
