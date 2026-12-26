import games, { liveRoom, lobbyRoom, matchmaking } from "#services/games";
import realtime from "#services/realtime";
import app from "@adonisjs/core/services/app";
import type { Identity } from "../app/types/game.js";
import logger from "@adonisjs/core/services/logger";
import server from "@adonisjs/core/services/server";
import { ServerResponse, type IncomingMessage } from "node:http";
import { ChessVariant, type MatchRequest } from "@primechess/types";
import { getGameRoom, getPlayersRoom, getSpectatorsRoom } from "#services/game_transport";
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

const playersPrefix = getPlayersRoom("");
const spectatorsPrefix = getSpectatorsRoom("");

const countSpectators = (gameId: string): number =>
    realtime.of("/").adapter.rooms.get(getSpectatorsRoom(gameId))?.size ?? 0;

const announceSpectators = (room: string): void => {
    if (!room.startsWith(spectatorsPrefix)) return;

    const gameId = room.slice(spectatorsPrefix.length);
    realtime.to(getGameRoom(gameId)).emit("game:event", gameId, {
        event: "spectators",
        count: countSpectators(gameId),
    });
};

realtime.of("/").adapter.on("join-room", announceSpectators);
realtime.of("/").adapter.on("leave-room", announceSpectators);

realtime.on("connection", (socket) => {
    socket.on("game:listen", async (gameId, respond) => {
        if (typeof gameId !== "string" || typeof respond !== "function") return;

        try {
            const role = await games.getRole(gameId, socket.data.identity);

            if (role) {
                await socket.join([
                    getGameRoom(gameId),
                    role === "player" ? getPlayersRoom(gameId) : getSpectatorsRoom(gameId),
                ]);
                socket.emit("game:event", gameId, { event: "spectators", count: countSpectators(gameId) });
            }

            respond(role !== null);
        } catch (error) {
            logger.error({ err: error, gameId }, "Failed to listen to a game");
            respond(false);
        }
    });

    socket.on("game:leave", async (gameId) => {
        if (typeof gameId !== "string") return;

        games.withdrawRematch(gameId, socket.data.identity);
        await Promise.all(
            [getGameRoom, getPlayersRoom, getSpectatorsRoom].map((getRoom) => socket.leave(getRoom(gameId))),
        );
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

    socket.on("live:listen", async (respond) => {
        if (typeof respond !== "function") return;

        await socket.join(liveRoom);
        respond(games.getLiveGames());
    });

    socket.on("lobby:leave", () => socket.leave(lobbyRoom));
    socket.on("live:leave", () => socket.leave(liveRoom));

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
    socket.on("disconnecting", () => {
        [...socket.rooms]
            .filter((room) => room.startsWith(playersPrefix))
            .forEach((room) => games.withdrawRematch(room.slice(playersPrefix.length), socket.data.identity));
    });
    socket.on("disconnect", () => matchmaking.cancel(socket.id));
});

app.ready(() => {
    const nodeServer = server.getNodeServer();
    if (!nodeServer) return;

    realtime.attach(nodeServer);
    app.terminating(() => realtime.close());
});
