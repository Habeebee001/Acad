import { withDatabase, loadDB } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
export async function GET(req: Request) {
  const user = await withDatabase(() => getSessionUser());
  if (!user) return Response.json({ error: "Log in first" }, { status: 401 });
  const encoder = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream({
    start(controller) {
      let closed = false, running = false, previous = "";
      const close = () => { if (closed) return; closed = true; clearInterval(timer); clearTimeout(timeout); req.signal.removeEventListener("abort", close); try { controller.close(); } catch {} };
      stop = close;
      const tick = async () => {
        if (closed || running) return; running = true;
        try {
          const data = await withDatabase(async () => {
            const db = loadDB(), current = db.users.find(x => x.id === user.id);
            if (!current || current.suspended || (current.tokenVersion || 0) !== (user.tokenVersion || 0)) return null;
            const messages = db.messages.filter(x => x.senderId === user.id || x.receiverId === user.id);
            const notifications = db.notifications.filter(x => x.userId === user.id);
            return JSON.stringify({ messages: messages.length, lastMessage: messages.at(-1)?.id, unread: notifications.filter(x => !x.isRead).length, notifications: notifications.length });
          });
          if (!data) { close(); return; }
          if (!closed) controller.enqueue(encoder.encode(data !== previous ? `data: ${data}\n\n` : ": heartbeat\n\n"));
          previous = data;
        } catch { close(); } finally { running = false; }
      };
      const timer = setInterval(tick, 3000), timeout = setTimeout(close, 25000);
      req.signal.addEventListener("abort", close);
      controller.enqueue(encoder.encode("retry: 5000\n\n"));
      void tick();
    },
    cancel() { stop(); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" } });
}
