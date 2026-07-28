// netlify/functions/stats.js
// 私人统计查看接口：访问 /api/stats?key=taishan2026 查看访客记录
// 输出按 sessionId 聚合的访问摘要：IP、停留时长、访问路径、地域
import { getStore } from "@netlify/blobs";

const SECRET_KEY = "taishan2026"; // 私钥，可自行修改

export default async (req) => {
  const url = new URL(req.url);
  const key = url.searchParams.get("key");

  if (key !== SECRET_KEY) {
    return new Response("Forbidden", { status: 403 });
  }

  const store = getStore("visits");
  const list = await store.list();
  const records = [];
  for (const b of list.blobs) {
    const rec = await store.get(b.key, { type: "json" });
    if (rec) records.push(rec);
  }

  // 按 sessionId 聚合：算出每个会话的停留时长
  const sessions = {};
  for (const r of records) {
    const sid = r.sessionId;
    if (!sessions[sid]) {
      sessions[sid] = {
        sessionId: sid,
        ip: r.ip,
        country: r.country || "",
        ua: r.ua,
        referer: r.referer || r.ref || "",
        path: r.path,
        firstEnter: r.ts,
        lastBeat: r.ts,
        eventCount: 0
      };
    }
    const s = sessions[sid];
    s.eventCount++;
    if (r.ts < s.firstEnter) s.firstEnter = r.ts;
    if (r.ts > s.lastBeat) s.lastBeat = r.ts;
  }

  // 转成数组并计算停留时长（秒）
  const summary = Object.values(sessions).map(s => ({
    ...s,
    durationSec: Math.round((s.lastBeat - s.firstEnter) / 1000),
    firstEnterHuman: new Date(s.firstEnter).toISOString(),
    lastBeatHuman: new Date(s.lastBeat).toISOString()
  }));

  // 按首次进入时间倒序
  summary.sort((a, b) => b.firstEnter - a.firstEnter);

  return new Response(
    JSON.stringify(
      {
        totalEvents: records.length,
        totalSessions: summary.length,
        sessions: summary
      },
      null,
      2
    ),
    {
      headers: { "Content-Type": "application/json; charset=utf-8" }
    }
  );
};
