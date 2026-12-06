import type { Server as SocketServer } from "socket.io";

type RealtimeGlobals = typeof globalThis & { testMadeSocketServer?: SocketServer };
const globals = globalThis as RealtimeGlobals;

export function setRealtimeServer(server: SocketServer) { globals.testMadeSocketServer = server; }
export function getRealtimeServer() { return globals.testMadeSocketServer ?? null; }
