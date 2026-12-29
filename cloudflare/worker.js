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

function cleanAnalysis(value) {
  return String(value || "")
    .replace(/\\*\\*/g, "")
    .replace(/^\\s*[*•]+\\s*/gm, "")
    .replace(/[ \\t]+\\n/g, "\\n")
    .replace(/\\n{3,}/g, "\\n\\n")
    .trim();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "Content-Type"
        }
      });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({
        service: "Brawl AI Vision",
        status: "online",
        model: MODEL
      });
    }

    if (url.pathname === "/activate" && request.method === "GET") {
      try {
        await env.AI.run(MODEL, { prompt: "agree" });
        return json({ ok: true, message: "Vision model activation request sent." });
      } catch (error) {
        return json({
          error: "Model activation failed",
          details: String(error?.message || error).slice(0, 300)
        }, 502);
      }
    }

    if (url.pathname !== "/analyze" || request.method !== "POST") {
      return json({
        error: "Not found",
        routes: ["/health", "POST /analyze"]
      }, 404);
    }

    if (!env.AI) {
      return json({ error: "Workers AI binding named AI is missing." }, 503);
    }

    try {
      const body = await request.json();
      const image = body && body.image;

      if (typeof image !== "string" ||
          !/^data:image\\/(jpeg|jpg|png|webp);base64,/.test(image)) {
        return json({
          error: "Send image as a base64 data URL in the image field."
        }, 400);
      }

      if (image.length > 4500000) {
        return json({ error: "Image is too large. Reduce screenshot size." }, 413);
      }

      const result = await env.AI.run(MODEL, {
        messages: [
          {
            role: "system",
            content: "أنت Brawl AI، محلل متخصص في Brawl Stars. افحص واجهة اللعبة أولًا وحدد نوع الشاشة: الردهة الرئيسية، اختيار الشخصيات، شاشة المباراة، النتيجة، أو متجر/قائمة. تجاهل نافذة BRAWL AI العائمة وأي نص خارجي. لا تعتبر الشخصية المعروضة في الردهة اختيارًا مؤكدًا للاعب؛ صفها كشخصية ظاهرة فقط. عند قراءة النمط والخريطة، افحص بطاقة المباراة أسفل منتصف الشاشة. اقرأ النص حرفيًا إذا كان واضحًا، ولا تخلط بين اسم النمط واسم الخريطة. إذا كانت الردهة ظاهرة، اذكر أن اختيار الشخصية لم يبدأ بعد ولا تعط توصية اختيار نهائية. ممنوع اختلاق اسم خريطة أو نمط أو شخصية. أجب بالعربية فقط وبنص عادي دون Markdown أو نجوم أو نقاط تعداد. استخدم العناوين بالترتيب: الحالة، النمط، الخريطة، الشخصية الظاهرة، التوصية، السبب، الثقة. إذا تعذرت قراءة معلومة فاكتب غير واضح بدل التخمين. لا تقدم توصية حاسمة إلا إذا كانت مرحلة الاختيار والخريطة واضحتين."
          },
          {
            role: "user",
            content: "حلل لقطة شاشة Brawl Stars الحالية. استخرج المعلومات الظاهرة فقط، ثم أعطني توصية عملية مختصرة لاختيار الشخصية أو اللعب."
          }
        ],
        image: image,
        max_tokens: 500,
        temperature: 0.2
      });

      let rawAnalysis;
      if (result && typeof result.response === "string") {
        rawAnalysis = result.response;
      } else if (result && typeof result.result === "string") {
        rawAnalysis = result.result;
      } else {
        rawAnalysis = JSON.stringify(result);
      }

      return json({
        ok: true,
        analysis: cleanAnalysis(rawAnalysis),
        model: MODEL
      });
    } catch (error) {
      return json({
        error: "Vision inference failed",
        details: String(error && (error.message || error)).slice(0, 400)
      }, 502);
    }
  }
};
