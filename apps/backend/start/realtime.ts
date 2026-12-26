import games, { lobbyRoom, matchmaking } from "#services/games";
import realtime from "#services/realtime";
import app from "@adonisjs/core/services/app";
import type { Identity } from "../app/types/game.js";
import logger from "@adonisjs/core/services/logger";
import server from "@adonisjs/core/services/server";
import { ServerResponse, type IncomingMessage } from "node:http";
import { ChessVariant, type MatchRequest } from "@primechess/types";
import { getGameRoom } from "#services/game_transport";
import { matchRequestValidator } from "#validators/game";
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

const canSearch = ({ userId, guestId }: Identity, { variant, isRated }: MatchRequest): boolean =>
    isRated ? userId !== null && variant === ChessVariant.Standard : userId !== null || guestId !== null;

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

    socket.on("lobby:listen", async (respond) => {
        if (typeof respond !== "function") return;

        await socket.join(lobbyRoom);
        respond(matchmaking.getOpenGames(socket.data.identity));
    });

    socket.on("lobby:join", async (openGameId, respond) => {
        if (typeof openGameId !== "string" || typeof respond !== "function") return;

        const { identity } = socket.data;

        if (identity.userId === null && identity.guestId === null) {
            respond(null);
            return;
        }

        try {
            respond(await matchmaking.join(openGameId, socket.id, identity));
        } catch (error) {
            logger.error({ err: error }, "Failed to join an open game");
            respond(null);
        }
    });

    socket.on("lobby:leave", () => socket.leave(lobbyRoom));

    socket.on("matchmaking:search", async (data, respond) => {
        if (typeof respond !== "function") return;

        const { identity } = socket.data;
        const [error, request] = await matchRequestValidator.tryValidate(data);

        if (error || !socket.connected || !canSearch(identity, request)) {
            respond(false);
            return;
        }

        try {
            await matchmaking.search({ id: socket.id, identity, request });
            respond(true);
        } catch (searchError) {
            logger.error({ err: searchError }, "Failed to search for an opponent");
            matchmaking.cancel(socket.id);
            respond(false);
        }
    });

    socket.on("matchmaking:cancel", () => matchmaking.cancel(socket.id));
    socket.on("disconnect", () => matchmaking.cancel(socket.id));
});

app.ready(() => {
    const nodeServer = server.getNodeServer();
    if (!nodeServer) return;

    realtime.attach(nodeServer);
    app.terminating(() => realtime.close());
});
