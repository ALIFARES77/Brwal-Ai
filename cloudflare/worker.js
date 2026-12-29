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
    .replace(/\*\*/g, "")
    .replace(/^\s*[*•-]+\s*/gm, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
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
      return json({ service: "Brawl AI Vision", status: "online", model: MODEL });
    }

    if (url.pathname === "/activate" && request.method === "GET") {
      try {
        await env.AI.run(MODEL, { prompt: "agree" });
        return json({ ok: true });
      } catch (error) {
        return json({ error: "Model activation failed", details: String(error?.message || error) }, 502);
      }
    }

    if (url.pathname !== "/analyze" || request.method !== "POST") {
      return json({ error: "Not found", routes: ["/health", "/activate", "POST /analyze"] }, 404);
    }

    if (!env.AI) {
      return json({ error: "AI binding named AI is missing" }, 503);
    }

    try {
      const body = await request.json();
      const image = body?.image;

      if (typeof image !== "string" || !/^data:image\/(jpeg|jpg|png|webp);base64,/.test(image)) {
        return json({ error: "Invalid image data URL" }, 400);
      }

      if (image.length > 6000000) {
        return json({ error: "Image is too large" }, 413);
      }

      const prompt = [
        "أنت محلل تنافسي متخصص في لعبة Brawl Stars. حلل الصورة نفسها بعناية ولا تعتمد على التخمين.",
        "ابدأ بتحديد نوع الشاشة: الردهة، اختيار الشخصيات، المباراة، النتيجة، الملف الشخصي، أو قائمة أخرى.",
        "استخرج اسم اللاعب في حقل مستقل باسم (اسم اللاعب). اقرأه فقط إذا كان ظاهرًا بوضوح كنص داخل الصورة، سواء في الردهة أو شاشة الملف الشخصي أو أثناء المباراة. لا تعتبر اسم الشخصية اسمًا للاعب. إذا لم يظهر الاسم أو تعذرت قراءته فاكتب (غير ظاهر/غير واضح) ولا تخمّن.",
        "استخرج اسم الخريطة في حقل مستقل باسم (الخريطة). لا تذكر اسم خريطة إلا إذا كان مكتوبًا بوضوح في الشاشة أو يمكن التعرف عليه بثقة عالية من صورة مرجعية واضحة؛ لا تستنتجه من مجرد ألوان أو شكل ساحة اللعب. أثناء المباراة إذا لم يظهر اسمها نصيًا فاكتب (غير ظاهر في هذه الشاشة) بدل اختراع اسم.",
        "اقرأ النمط فقط إذا كان ظاهرًا أو مؤكدًا بصريًا، وإلا فاكتب (غير واضح).",
        "ميّز بوضوح بين اسم اللاعب واسم الشخصية، وبين شخصية اللاعب المختارة وشخصيات زملائه والخصوم والشخصية المعروضة في المعاينة. لا تخلط بينها.",
        "إذا كانت الشاشة في الردهة، فلا تدّع أن اللاعب في مرحلة اختيار الشخصية ولا تقدم اختيارًا نهائيًا.",
        "المهمة الأساسية هي تقديم قرارات Ranked Draft وليست وصف الصورة فقط. حدّد بدقة هل المرحلة Ban أو Pick أو Gameplay أو غير ذلك، ولا تخلط بين مراحل المسودة.",
        "في مرحلة Ban: حلل الخريطة والنمط، ثم اقترح قائمة مرتبة من 3 شخصيات لحظرها لأنها قد تكون قوية أو مزعجة على هذه الخريطة والنمط. اذكر سبب كل حظر. لا تعتبر الشخصيات المحظورة بالفعل اقتراحات جديدة. إذا لم تكن الخريطة أو النمط واضحين، اطلب توضيحهما بدل تقديم قائمة واثقة.",
        "في مرحلة Pick: اقرأ الشخصيات التي اختارها فريق اللاعب والشخصيات التي اختارها الخصوم كلٌّ على حدة. لا تخلط بين الجانبين ولا تفترض أن أيقونة غير واضحة شخصية مؤكدة. رشّح أفضل 3 شخصيات متاحة ليختار اللاعب واحدة منها، مع ترتيبها وشرح التوافق مع الزملاء، ومواجهة الخصوم، وملاءمة الخريطة والنمط، والدور الذي يكمل التشكيلة. استبعد الشخصيات المختارة بالفعل والمحظورة إذا أمكن تأكيدها.",
        "إذا كانت اختيارات الزملاء أو الخصوم لم تظهر بعد، اذكر أنها غير معروفة ولا تبنِ عليها استنتاجًا. حدّث التوصية وفق المعلومات المرئية في اللقطة الحالية فقط.",
        "لا تقدم توصية عامة منفصلة عن التشكيلتين. الأولوية هي ملاءمة الخريطة والنمط، والتآزر مع الزملاء، والـ counters ضد الخصوم. وضح أي عامل رجّح الاختيار.",
        "إذا كانت لقطة أثناء المباراة، لا تقدم Ban أو Pick؛ صف ما يمكن رؤيته فقط.",
        "إذا كانت لقطة في الردهة أو قائمة أخرى خارج المسودة، وضح أن مرحلة Ranked Draft غير ظاهرة واطلب فتح شاشة المسودة.",
        "إذا كانت لقطة أثناء المباراة، صف ما يمكن رؤيته فقط ولا تحاول اختراع أسماء لاعبين أو أحداث خارج الإطار.",
        "افصل الحقائق المرئية عن الاستنتاجات. اذكر درجة ثقة منخفضة عندما تكون الصورة صغيرة أو غير واضحة.",
        "أجب بالعربية المصرية الواضحة، مختصرًا ومنظمًا بهذا الترتيب:",
        "نوع الشاشة:",
        "اسم اللاعب:",
        "النمط:",
        "الخريطة:",
        "مرحلة Ranked: Ban / Pick / Gameplay / غير ذلك",
        "اسم اللاعب:",
        "النمط والخريطة:",
        "اختيارات فريق اللاعب:",
        "اختيارات الخصوم:",
        "اقتراحات Ban مرتبة (في مرحلة Ban فقط):",
        "أفضل 3 اختيارات للاعب (في مرحلة Pick فقط):",
        "سبب كل ترشيح: الخريطة والنمط + التآزر مع الزملاء + مواجهة الخصوم:",
        "ما الذي لا يمكن تأكيده:",
        "الثقة: منخفضة / متوسطة / مرتفعة.",
        "لا تستخدم أسماء خرائط أو شخصيات إلا إذا كانت مقروءة أو واضحة بصريًا. لا تملأ الأقسام بمعلومات مخترعة."
      ].join("\n");

      const result = await env.AI.run(MODEL, {
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: image } }
            ]
          }
        ],
        max_tokens: 650,
        temperature: 0.1,
        top_p: 0.8
      });

      const raw = typeof result?.response === "string"
        ? result.response
        : typeof result?.result === "string"
          ? result.result
          : JSON.stringify(result);

      return json({
        ok: true,
        analysis: cleanAnalysis(raw),
        model: MODEL
      });
    } catch (error) {
      return json({
        error: "Vision inference failed",
        details: String(error?.message || error).slice(0, 400)
      }, 502);
    }
  }
};
