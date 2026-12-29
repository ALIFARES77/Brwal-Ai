import { rankDraft } from "./strategy.js";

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
        "أنت محلل شاشة Ranked في Brawl Stars. اقرأ الصورة فقط ولا تخترع معلومات.",
        "أعد النتيجة ككائن JSON صالح فقط دون Markdown أو شرح خارجه، وبالمفاتيح التالية:",
        "{\"screen\":\"draft_ban|draft_pick|gameplay|other\",\"mode\":\"اسم النمط أو unknown\",\"map\":\"اسم الخريطة المقروء أو unknown\",\"mapTrait\":\"open|walls|bushes|unknown\",\"allies\":[\"شخصيات فريق اللاعب المؤكدة\"],\"enemies\":[\"شخصيات الخصوم المؤكدة\"],\"banned\":[\"الشخصيات المحظورة بوضوح\"],\"confidence\":\"low|medium|high\",\"notes\":\"سبب موجز للغموض\"}",
        "استخرج اسم الخريطة والنمط فقط إذا كانا ظاهرين بوضوح. mapTrait يصف شكل الخريطة: open للمفتوحة، walls لكثيرة الجدران، bushes لكثيرة الشجيرات؛ وإلا unknown.",
        "في شاشة Ban أو Pick افصل allies عن enemies بدقة، وأضف فقط الشخصيات التي تستطيع التعرف عليها بثقة. لا تضع شخصية المعاينة ضمن فريق ما لم تكن مختارة بوضوح.",
        "لا تخلط بين أسماء اللاعبين وأسماء الشخصيات. لا تستنتج اختيارات غير ظاهرة. إذا لم تكن في المسودة فاكتب screen المناسب ولا تضع picks.",
        "أخرج JSON فقط."
      ].join("\\n");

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

      let extracted = null;
      try {
        const first = raw.indexOf("{");
        const last = raw.lastIndexOf("}");
        if (first >= 0 && last > first) extracted = JSON.parse(raw.slice(first, last + 1));
      } catch (_) {}

      let draft = null;
      if (extracted && ["draft_ban", "draft_pick"].includes(extracted.screen)) {
        draft = rankDraft({
          mode: extracted.mode,
          mapTrait: extracted.mapTrait,
          allies: extracted.allies,
          enemies: extracted.enemies,
          banned: extracted.banned
        });
      }

      const lines = [];
      if (extracted) {
        lines.push("نوع الشاشة: " + (extracted.screen || "غير واضح"));
        lines.push("النمط: " + (extracted.mode || "غير معروف"));
        lines.push("الخريطة: " + (extracted.map || "غير معروفة"));
        lines.push("ملامح الخريطة: " + (extracted.mapTrait || "غير معروفة"));
        lines.push("اختيارات فريقك المؤكدة: " + ((extracted.allies || []).join("، ") || "لا توجد/غير ظاهرة"));
        lines.push("اختيارات الخصوم المؤكدة: " + ((extracted.enemies || []).join("، ") || "لا توجد/غير ظاهرة"));
        if (draft && extracted.screen === "draft_pick") {
          lines.push("أفضل 3 اختيارات مبدئية:");
          draft.pick.forEach((p,i)=>lines.push((i+1)+") "+p.name+" — "+p.role+" | تقييم "+p.score+" | النمط "+p.modeFit+"/5 | الخريطة "+p.mapFit+"/5 | تآزر "+p.synergy+" | مواجهة "+p.counters+" | مخاطر "+p.danger));
        } else if (draft && extracted.screen === "draft_ban") {
          lines.push("أفضل 3 حظورات مبدئية:");
          draft.ban.forEach((p,i)=>lines.push((i+1)+") "+p.name+" — "+p.role+" | تقييم "+p.score));
        }
        lines.push("الثقة في قراءة الشاشة: " + (extracted.confidence || "غير محددة"));
        if (extracted.notes) lines.push("ملاحظات: " + extracted.notes);
      }
      return json({
        ok: true,
        analysis: cleanAnalysis(lines.join("\n") || raw),
        extracted: extracted || null,
        draft,
        strategyVersion: draft?.version || null,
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
