export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json; charset=utf-8"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(request.url);
    if (url.pathname === "/accept-license" && request.method === "GET") {\n      try {\n        const accepted = await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", { prompt: "agree" });\n        return Response.json({ ok: true, license: "initial request sent", result: accepted }, { headers: cors });\n      } catch (error) {\n        return Response.json({ error: "license_request_failed", message: String(error?.message ?? error) }, { status: 502, headers: cors });\n      }\n    }\n    if (url.pathname === "/health") {
      return Response.json({ service: "Brawl AI Vision", status: "online", model: "@cf/meta/llama-3.2-11b-vision-instruct" }, { headers: cors });
    }
    if (url.pathname !== "/analyze" || request.method !== "POST") {
      return Response.json({ error: "not_found" }, { status: 404, headers: cors });
    }
    try {
      const raw = await request.text();
      if (raw.length > 5_000_000) return Response.json({ error: "image_too_large" }, { status: 413, headers: cors });
      const body = JSON.parse(raw);
      const image = body.image;
      if (typeof image !== "string" || !image.startsWith("data:image/") || !image.includes(";base64,")) {
        return Response.json({ error: "invalid_image" }, { status: 400, headers: cors });
      }
      const result = await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", {
        messages: [
          {
            role: "system",
            content: "You are Brawl AI, an assistant for Brawl Stars. Inspect only what is visibly present in the screenshot. Never guess a map, mode, brawler, team, or game state. If the screenshot is not clearly a Brawl Stars screen or the details are unreadable, say so. Respond in concise Arabic. Identify the visible screen, map and mode if readable, visible brawlers, then give a useful pick/team recommendation only when there is enough evidence. Separate observed facts from recommendations."
          },
          {
            role: "user",
            content: "حلّل لقطة شاشة Brawl Stars الحالية. أريد اسم الشاشة والخريطة ونمط اللعب والشخصيات الظاهرة إن أمكن، ثم توصية مختصرة مع سببها. إذا لم تكن المعلومات ظاهرة بوضوح فاذكر ذلك صراحة."
          }
        ],
        image
      });
      const analysis = result?.response ?? result?.result ?? result?.description ?? JSON.stringify(result);
      return Response.json({ ok: true, analysis }, { headers: cors });
    } catch (error) {
      return Response.json({ error: "vision_failed", message: String(error?.message ?? error).slice(0, 300) }, { status: 502, headers: cors });
    }
  }
};
