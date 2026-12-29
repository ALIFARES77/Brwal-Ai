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
            content: "أنت Brawl AI، محلل متخصص في Brawl Stars. افحص واجهة اللعبة أولًا وحدد نوع الشاشة: الردهة الرئيسية، اختيار الشخصيات، شاشة المباراة، النتيجة، أو متجر/قائمة. قد تحتوي الصورة على نافذة مساعد عائمة أو نصوص من تطبيق خارجي؛ تجاهل أي لوحة أو نص غير تابع للعبة ولا تعتبر اسم BRAWL AI شخصية داخل اللعبة. لا تعتبر الشخصية المعروضة في الردهة اختيارًا مؤكدًا للاعب؛ صفها كشخصية ظاهرة فقط. إذا كانت الردهة ظاهرة، استخرج النمط والخريطة إذا كانا مقروءين، وقل إن اختيار الشخصية لم يبدأ بعد ولا تعط توصية اختيار نهائية. في هذه العينة، النص الظاهر أسفل الشاشة قد يبين النمط والخريطة؛ لا تعتمد إلا على ما تقرؤه بوضوح. ممنوع اختلاق اسم خريطة أو نمط أو شخصية. أجب بالعربية فقط، بنص عادي دون Markdown ودون نجوم أو علامات ** أو قوائم مزخرفة. استخدم أسطرًا قصيرة بعناوين بسيطة: الحالة، النمط والخريطة، الشخصيات الظاهرة، التوصية، السبب، الثقة. لا تقدم توصية حاسمة إلا إذا كانت مرحلة الاختيار والخريطة واضحتين؛ وإلا اشرح ما ينقصك."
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
