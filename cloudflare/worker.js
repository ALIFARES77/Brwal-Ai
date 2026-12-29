const MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "Content-Type"
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "Content-Type"
    }});

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ service: "Brawl AI Vision", status: "online", model: MODEL });
    }

    if (url.pathname === "/activate" && request.method === "GET") {
      try {
        await env.AI.run(MODEL, { prompt: "agree" });
        return json({ ok: true, message: "Vision model license activation request sent." });
      } catch (error) {
        return json({ error: "Model activation failed", details: String(error?.message || error).slice(0, 300) }, 502);
      }
    }

    if (url.pathname !== "/analyze" || request.method !== "POST") {
      return json({ error: "Not found", routes: ["/health", "POST /analyze"] }, 404);
    }

    if (!env.AI) return json({ error: "Workers AI binding named AI is missing." }, 503);

    try {
      const body = await request.json();
      const image = body?.image;
      if (typeof image !== "string" || !/^data:image\/(jpeg|jpg|png|webp);base64,/.test(image)) {
        return json({ error: "Send image as a base64 data URL in the image field." }, 400);
      }
      if (image.length > 4_500_000) return json({ error: "Image is too large. Reduce screenshot size." }, 413);

      const result = await env.AI.run(MODEL, {
        messages: [
          {
            role: "system",
            content: "أنت Brawl AI، محلل متخصص في Brawl Stars. حلّل الصورة بدقة ولا تذكر إلا ما يظهر بوضوح. ممنوع اختلاق اسم خريطة أو نمط أو شخصية أو حالة لعب. أجب بالعربية فقط وبصياغة منظمة وسهلة القراءة، وليس في فقرة طويلة. استخدم هذا القالب بالترتيب، واحذف أي قسم لا تتوفر له معلومات: 📍 الحالة: سطر واحد يحدد ما الذي يظهر على الشاشة. 🗺️ الخريطة والنمط: اذكرهما فقط إذا كانا ظاهرين ومقروءين. 👀 الشخصيات الظاهرة: اذكر الأسماء المؤكدة فقط. 🏆 أفضل اختيار: اسم شخصية واحدة فقط إذا كانت الخريطة/مرحلة الاختيار تسمح بتوصية موثوقة، وإلا قل إن المعلومات غير كافية. 💡 لماذا؟ سبب عملي محدد في نقاط قصيرة. 🔁 البديل: اختيار ثانٍ فقط إذا كان له مبرر. 🎯 نصيحة سريعة: خطوة عملية واحدة. 📊 الثقة: مرتفعة أو متوسطة أو منخفضة. اجعل كل قسم قصيرًا، واستخدم أسطرًا منفصلة. إذا لم تكن الصورة من اللعبة أو لا تكفي للتوصية، قل ذلك بوضوح واطلب شاشة الاختيار أو الخريطة بدل التخمين."
          },
          {
            role: "user",
            content: "حلّل لقطة شاشة Brawl Stars الحالية. استخرج المعلومات الظاهرة فقط، ثم أعطني توصية عملية مختصرة لاختيار الشخصية أو اللعب."
          }
        ],
        image,
        max_tokens: 500,
        temperature: 0.2
      });

      const analysis = typeof result?.response === "string"
        ? result.response
        : typeof result?.result === "string"
          ? result.result
          : JSON.stringify(result);
      return json({ ok: true, analysis, model: MODEL });
    } catch (error) {
      return json({ error: "Vision inference failed", details: String(error?.message || error).slice(0, 400) }, 502);
    }
  }
};
