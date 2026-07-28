// netlify/functions/track.js
// 访客行为上报接口：接收 enter/beat/leave 事件，记录真实 IP 与时间戳
import { getStore } from "@netlify/blobs";

export default async (req) => {
  // 处理 CORS 预检
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      }
    });
  }

  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const data = await req.json();
    // 从请求头取真实访客 IP（Netlify 会填充 x-forwarded-for）
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("client-ip") ||
      "unknown";
    const ua = req.headers.get("user-agent") || "";
    const referer = req.headers.get("referer") || "";
    const country = req.headers.get("x-country") || ""; // Netlify 自动填充国家码

    const store = getStore("visits");
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    await store.setJSON(id, {
      sessionId: data.sessionId || "unknown",
      type: data.type || "enter",      // enter | beat | leave
      path: data.path || "/",
      ref: data.ref || "",
      ts: data.ts || Date.now(),        // 客户端时间戳
      ip,
      ua,
      referer,
      country,
      receivedAt: new Date().toISOString() // 服务端时间
    });

    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      }
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, err: e.message }), {
      status: 500,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
    });
  }
};
