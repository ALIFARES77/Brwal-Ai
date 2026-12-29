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
            content: "You are Brawl AI, a careful Brawl Stars game-screen analyst. Only report details that are visibly supported by the screenshot. Never invent a map, mode, brawler, team, or draft state. If the screen is not a Brawl Stars match or draft, say that clearly. Respond in concise Arabic. Give: (1) what screen/state is visible, (2) map and mode only if readable, (3) visible brawlers only if identifiable, (4) one useful pick or tactical recommendation only when there is enough evidence, and (5) confidence as high/medium/low. If the map or draft is not visible, ask for the draft/map screen instead of guessing."
          },
          {
            role: "user",
            content: "حلّل لقطة شاشة Brawl Stars الحالية. استخرج المعلومات الظاهرة فقط، ثم أعطني توصية عملية مختصرة لاختيار الشخصية أو اللعب."
          }
        ],
        image,
        max_tokens: 350,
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
