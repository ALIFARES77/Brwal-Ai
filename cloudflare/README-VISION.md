# تشغيل تحليل الصور عبر Cloudflare Workers AI

هذا الملف يضيف مسار `POST /analyze` ويستخدم نموذج الرؤية `@cf/meta/llama-3.2-11b-vision-instruct`.

## مهم قبل النشر
- الكود في `worker-vision.js` هو كود Worker بديل مبسط؛ لا تستبدل Worker الحالي قبل حفظ نسخة منه. هذا المثال لا يحتوي على مسارات اللاعب أو battlelog القديمة.
- يجب تفعيل Workers AI وربط AI binding باسم `AI` من إعدادات Worker > Settings > Bindings > Add > Workers AI.
- النموذج له حصة مجانية محدودة: 10,000 Neurons يوميًا على الخطة المجانية حسب وثائق Cloudflare. بعد استنفادها تتوقف الطلبات حتى إعادة ضبط الحصة؛ لا تفعل إرسالًا سريعًا مستمرًا.
- أول استخدام للنموذج يتطلب قبول ترخيص Meta وسياسة الاستخدام. نفّذ طلب الموافقة الأولي من لوحة Workers AI كما توضّح وثائق Cloudflare قبل اختبار التحليل.
- لا تضع أي API token في التطبيق أو المستودع.

## المسارات
- `GET /health` يعيد حالة الخدمة.
- `POST /analyze` يستقبل JSON بالشكل `{"image":"data:image/jpeg;base64,..."}` ويعيد `{"ok":true,"analysis":"..."}`.

## النشر
1. احفظ نسخة من كود Worker الحالي.
2. افتح Worker `steep-butterfly-6ec1` في Cloudflare Dashboard.
3. أضف Workers AI binding باسم `AI`.
4. استبدل كود Worker بالكود الموجود في `cloudflare/worker-vision.js` ثم Deploy.
5. اختبر `/health` أولًا، ثم شغّل التطبيق واسمح بمشاركة الشاشة.

المصدر الرسمي: https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/
