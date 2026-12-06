import { createServer, type Server as HttpServer } from "node:http";
import { once } from "node:events";
import { loadEnvConfig } from "@next/env";

const dev = process.env.NODE_ENV !== "production";
loadEnvConfig(process.cwd(), dev);

async function startServer() {
const [{ default: next }, { Server: SocketServer }, { connectDB }, { default: Cookiesdb }, { default: User }, { default: SocialConnection }, { default: StudyGroup }, { default: DirectMessage }, { setRealtimeServer }] = await Promise.all([
  import("next"), import("socket.io"), import("./lib/config/mongodb"), import("./lib/db/models/cookiesdb"), import("./lib/db/models/User"), import("./lib/db/models/SocialConnection"), import("./lib/db/models/StudyGroup"), import("./lib/db/models/DirectMessage"), import("./lib/realtime/server"),
]);

function cookieValue(header: string | undefined, name: string) {
  return header?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1) ?? "";
}

async function availablePort(start: number) {
  for (let port = start; port < start + 100; port += 1) {
    const probe: HttpServer = createServer();
    try {
      probe.listen(port, "0.0.0.0");
      await once(probe, "listening");
      await new Promise<void>((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
      return port;
    } catch (error) {
      if (probe.listening) await new Promise<void>((resolve) => probe.close(() => resolve()));
      if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE") throw error;
    }
  }
  throw new Error("No available port found for Cosmos.");
}

const hostname = process.env.HOST || "0.0.0.0";
const port = process.env.PORT ? Number(process.env.PORT) : await availablePort(3000);
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
await app.prepare();

const httpServer = createServer((request, response) => handle(request, response));
const io = new SocketServer(httpServer, { serveClient: false, maxHttpBufferSize: 32 * 1024 });
setRealtimeServer(io);

io.use(async (socket, nextSocket) => {
  try {
    await connectDB();
    const sessionId = decodeURIComponent(cookieValue(socket.request.headers.cookie, "__sessionToken"));
    const refreshId = decodeURIComponent(cookieValue(socket.request.headers.cookie, "__refToken"));
    const session = await Cookiesdb.findOne({ sessionid: sessionId, refid: refreshId, sessionexp: { $gt: Date.now() }, refexp: { $gt: Date.now() } }, { userid: 1 }).lean();
    if (!session) return nextSocket(new Error("Sign in to use chat."));
    const user = await User.findById(session.userid, { username: 1 }).lean();
    if (!user) return nextSocket(new Error("Account is unavailable."));
    socket.data.userId = String(session.userid);
    socket.data.username = user.username;
    nextSocket();
  } catch { nextSocket(new Error("Could not verify your session.")); }
});

io.on("connection", (socket) => {
  const userId = socket.data.userId as string;
  socket.join(`user:${userId}`);

  socket.on("group:join", async (groupId: string, done?: (ok: boolean) => void) => {
    try {
      if (typeof groupId !== "string" || !/^[a-f\d]{24}$/i.test(groupId)) return done?.(false);
      await connectDB();
      const isMember = await StudyGroup.exists({ _id: groupId, "members.userId": userId });
      if (!isMember) return done?.(false);
      await socket.join(`group:${groupId}`); done?.(true);
    } catch { done?.(false); }
  });

  socket.on("dm:join", async (username: string, done?: (ok: boolean) => void) => {
    try {
      if (typeof username !== "string") return done?.(false);
      await connectDB();
      const peer = await User.findOne({ username: username.toLowerCase() }, { _id: 1 }).lean();
      if (!peer || String(peer._id) === userId) return done?.(false);
      const isFriend = await SocialConnection.exists({ status: "accepted", $or: [{ requesterId: userId, recipientId: peer._id }, { requesterId: peer._id, recipientId: userId }] });
      if (!isFriend) return done?.(false);
      await socket.join(`dm:${[userId, String(peer._id)].sort().join(":")}`); done?.(true);
    } catch { done?.(false); }
  });

  socket.on("dm:send", async (input: { username?: unknown; text?: unknown }, done?: (result: { ok: boolean; message?: string }) => void) => {
    try {
      const username = typeof input?.username === "string" ? input.username.trim().toLowerCase() : "";
      const text = typeof input?.text === "string" ? input.text.trim() : "";
      if (!username || !text || text.length > 2000) return done?.({ ok: false, message: "Messages must be 1 to 2,000 characters." });
      const now = Date.now();
      if (typeof socket.data.lastMessageAt === "number" && now - socket.data.lastMessageAt < 300) return done?.({ ok: false, message: "Please wait a moment before sending another message." });
      await connectDB();
      const sender = await User.findById(userId, { username: 1 }).lean();
      const peer = await User.findOne({ username }, { _id: 1, username: 1 }).lean();
      if (!sender || !peer || String(peer._id) === userId) return done?.({ ok: false, message: "That friend is not available." });
      const isFriend = await SocialConnection.exists({ status: "accepted", $or: [{ requesterId: userId, recipientId: peer._id }, { requesterId: peer._id, recipientId: userId }] });
      if (!isFriend) return done?.({ ok: false, message: "Messages are available between friends only." });
      const message = await DirectMessage.create({ senderId: userId, recipientId: peer._id, text });
      socket.data.lastMessageAt = now;
      const sentAt = message.createdAt.toISOString();
      io.to(`user:${userId}`).emit("dm:new", { id: String(message._id), text, sentByMe: true, peerUsername: peer.username, createdAt: sentAt });
      io.to(`user:${String(peer._id)}`).emit("dm:new", { id: String(message._id), text, sentByMe: false, peerUsername: sender.username, createdAt: sentAt });
      done?.({ ok: true });
    } catch { done?.({ ok: false, message: "Could not send this message. Try again." }); }
  });
});

httpServer.listen(port, hostname, () => {
  console.log(`> Cosmos with real-time chat listening on http://${hostname}:${port} (${dev ? "development" : "production"})`);
});
}

startServer().catch((error) => {
  console.error("Could not start the Cosmos server:", error);
  process.exitCode = 1;
});
