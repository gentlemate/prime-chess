import games from "#services/games";
import realtime from "#services/realtime";
import app from "@adonisjs/core/services/app";
import type { Identity } from "../app/types/game.js";
import logger from "@adonisjs/core/services/logger";
import server from "@adonisjs/core/services/server";
import { ServerResponse, type IncomingMessage } from "node:http";
import { getGameRoom } from "#services/game_transport";
import IdentityMiddleware from "#middleware/identity_middleware";
import InitializeAuthMiddleware from "@adonisjs/auth/initialize_auth_middleware";

const identify = async (message: IncomingMessage): Promise<Identity> => {
    const reply = new ServerResponse(message);
    const ctx = server.createHttpContext(
        server.createRequest(message, reply),
        server.createResponse(message, reply),
        app.container.createResolver(),
    );

    await new InitializeAuthMiddleware().handle(ctx, async () => {});
    await new IdentityMiddleware().handle(ctx, async () => {});

    return ctx.identity;
};

realtime.use(async (socket, next) => {
    try {
        socket.data.identity = await identify(socket.request);
        next();
    } catch (error) {
        logger.error({ err: error }, "Failed to identify a player");
        next(new Error("Failed to identify the player"));
    }
});

realtime.on("connection", (socket) => {
    socket.on("game:listen", async (gameId, respond) => {
        if (typeof gameId !== "string" || typeof respond !== "function") return;

        try {
            const isPlayer = await games.isPlayer(gameId, socket.data.identity);
            if (isPlayer) await socket.join(getGameRoom(gameId));
            respond(isPlayer);
        } catch (error) {
            logger.error({ err: error, gameId }, "Failed to listen to a game");
            respond(false);
        }
    });
});

app.ready(() => {
    const nodeServer = server.getNodeServer();
    if (!nodeServer) return;

    realtime.attach(nodeServer);
    app.terminating(() => realtime.close());
});
