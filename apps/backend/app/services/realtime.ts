import { Server } from "socket.io";
import app from "@adonisjs/core/services/app";
import type { Identity } from "../types/game.js";
import type { ClientEvents, ServerEvents } from "@primechess/types";

export type RealtimeServer = Server<ClientEvents, ServerEvents, Record<string, never>, { identity: Identity }>;

const realtime: RealtimeServer = new Server({
    serveClient: false,
    cors: { origin: !app.inProduction, credentials: true },
});

export default realtime;
