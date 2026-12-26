import { test } from "@japa/runner";
import games from "#services/games";
import type { GameEvent, LiveGame, OpenGame } from "@primechess/types";
import type { ApiClient } from "@japa/api-client";
import { io, type Socket } from "socket.io-client";
import { once } from "node:events";
import { black, post, white } from "../helpers.js";

const guestCookies = async (client: ApiClient): Promise<{ gameId: string; cookie: string }> => {
    const response = await client.post("/games/create").json({ variant: 0, timeControl: null, side: "white" });
    const cookies = [response.headers()["set-cookie"] ?? []].flat();

    return { gameId: response.body().gameId, cookie: cookies.map((value) => value.split(";")[0]).join("; ") };
};

const connect = (cookie?: string): Socket =>
    io(`http://${process.env.HOST}:${process.env.PORT}`, {
        forceNew: true,
        transports: ["websocket"],
        extraHeaders: cookie ? { cookie } : {},
    });

const listen = (socket: Socket, gameId: unknown): Promise<boolean> =>
    socket.timeout(2000).emitWithAck("game:listen", gameId);

const waitFor = (socket: Socket, gameId: string, name: GameEvent["event"]): Promise<GameEvent> =>
    new Promise((resolve) => {
        socket.on("game:event", (receivedId: string, event: GameEvent) => {
            if (receivedId === gameId && event.event === name) resolve(event);
        });
    });

test.group("Realtime", () => {
    test("send the events of a game to its players", async ({ client, assert, cleanup }) => {
        const { gameId, cookie } = await guestCookies(client);
        const socket = connect(cookie);
        cleanup(() => {
            socket.disconnect();
        });

        assert.isTrue(await listen(socket, gameId));

        const received = waitFor(socket, gameId, "player-joined");
        await post(client, `/games/${gameId}/join`, white);
        const event = await received;

        assert.isTrue(event.event === "player-joined" && event.session.hasStarted);
    });

    test("refuse to send a game that has not started to someone else", async ({ client, assert, cleanup }) => {
        const { gameId, cookie } = await guestCookies(client);
        const unknown = connect();
        const forged = connect(cookie.replace(/.{8}$/, "AAAAAAAA"));
        const events: unknown[] = [];
        cleanup(() => {
            unknown.disconnect();
            forged.disconnect();
        });
        unknown.on("game:event", (...event) => events.push(event));

        assert.isFalse(await listen(unknown, gameId));
        assert.isFalse(await listen(forged, gameId));
        assert.isFalse(await listen(unknown, "unknown"));

        await post(client, `/games/${gameId}/join`, white);
        await listen(unknown, "unknown");
        assert.lengthOf(events, 0);
    });

    test("ignore invalid messages", async ({ client, assert, cleanup }) => {
        const { gameId, cookie } = await guestCookies(client);
        const socket = connect(cookie);
        cleanup(() => {
            socket.disconnect();
        });

        socket.emit("game:listen");
        socket.emit("game:listen", gameId);
        socket.emit("game:listen", { id: gameId }, "respond");

        assert.isTrue(await listen(socket, gameId));
    });

    test("find an opponent for two players", async ({ client, assert, cleanup }) => {
        const request = { variant: 0, timeControl: { initial: 300, increment: 0 }, isRated: false, ratingRange: null };
        const search = (socket: Socket, data: unknown): Promise<boolean> =>
            socket.timeout(2000).emitWithAck("matchmaking:search", data);
        const guests = await Promise.all([guestCookies(client), guestCookies(client), guestCookies(client)]);
        const sockets = guests.map(({ cookie }) => connect(cookie));
        const unknown = connect();
        cleanup(() => {
            [...sockets, unknown].forEach((socket) => socket.disconnect());
        });

        assert.isFalse(await search(unknown, request));
        assert.isFalse(await search(sockets[0], { ...request, timeControl: null }));
        assert.isFalse(await search(sockets[0], { ...request, isRated: true }));
        assert.isTrue(await search(sockets[2], request));
        sockets[2].disconnect();
        await listen(sockets[0], "unknown");

        const found = sockets.slice(0, 2).map((socket) => once(socket as any, "matchmaking:found"));
        assert.isTrue(await search(sockets[0], request));
        assert.isTrue(await search(sockets[1], request));
        const [[first], [second]] = await Promise.all(found);

        assert.equal(first, second);
        assert.isTrue(await listen(sockets[0], first));
        assert.isTrue(await listen(sockets[1], first));
    });

    test("let spectators follow a game without the chat", async ({ client, assert, cleanup }) => {
        const { gameId, cookie } = await guestCookies(client);
        await post(client, `/games/${gameId}/join`, black);
        const [player, spectator] = [connect(cookie), connect()];
        const spectatorEvents: string[] = [];
        cleanup(() => {
            player.disconnect();
            spectator.disconnect();
        });
        spectator.on("game:event", (_, { event }: GameEvent) => spectatorEvents.push(event));

        assert.isTrue(await listen(player, gameId));
        const counts: number[] = [];
        player.on("game:event", (_, event: GameEvent) => {
            if (event.event === "spectators") counts.push(event.count);
        });
        assert.isTrue(await listen(spectator, gameId));

        const message = waitFor(player, gameId, "message");
        await post(client, `/games/${gameId}/messages`, black, { text: " Good luck " });
        const received = await message;
        assert.isTrue(received.event === "message" && received.message.text === "Good luck");

        const update = waitFor(spectator, gameId, "update");
        await post(client, `/games/${gameId}/resign`, black);
        await update;
        assert.notInclude(spectatorEvents, "message");

        const isLeft = new Promise<void>((resolve) => {
            player.on("game:event", (_, event: GameEvent) => {
                if (event.event === "spectators" && event.count === 0) resolve();
            });
        });
        spectator.emit("game:leave", gameId);
        await isLeft;
        assert.deepEqual(counts, [1, 0]);
    });

    test("withdraw the rematch offer of a player who leaves", async ({ client, assert, cleanup }) => {
        const { gameId, cookie } = await guestCookies(client);
        await post(client, `/games/${gameId}/join`, black);
        const socket = connect(cookie);
        cleanup(() => {
            socket.disconnect();
        });
        await listen(socket, gameId);
        await post(client, `/games/${gameId}/resign`, black);
        await client.post(`/games/${gameId}/rematch`).header("cookie", cookie);
        const offered = await post(client, `/games/${gameId}/join`, black);
        socket.emit("game:leave", gameId);
        await listen(socket, "unknown");
        const withdrawn = await post(client, `/games/${gameId}/join`, black);

        assert.equal(offered.body().session.rematchOfferIndex, 0);
        assert.isNull(withdrawn.body().session.rematchOfferIndex);
    });

    test("join a game from the lobby", async ({ client, assert, cleanup }) => {
        const request = { variant: 1, timeControl: { initial: 60, increment: 0 }, isRated: false, ratingRange: null };
        const guests = await Promise.all([guestCookies(client), guestCookies(client)]);
        const [seeker, visitor] = guests.map(({ cookie }) => connect(cookie));
        const unknown = connect();
        cleanup(() => {
            [seeker, visitor, unknown].forEach((socket) => socket.disconnect());
        });
        const join = (socket: Socket, id: unknown): Promise<string | null> =>
            socket.timeout(2000).emitWithAck("lobby:join", id);

        assert.deepEqual(await visitor.timeout(2000).emitWithAck("lobby:listen"), []);
        const updated = once(visitor as any, "lobby:update");
        await seeker.timeout(2000).emitWithAck("matchmaking:search", request);
        const [openGames] = (await updated) as [OpenGame[]];
        assert.containsSubset(openGames, [{ ...request, username: null, rating: null }]);
        assert.notEqual(openGames[0].id, seeker.id);

        assert.isNull(await join(visitor, "unknown"));
        assert.isNull(await join(unknown, openGames[0].id));
        assert.isNull(await join(seeker, openGames[0].id));

        const found = once(seeker as any, "matchmaking:found");
        const emptied = once(visitor as any, "lobby:update");
        const gameId = await join(visitor, openGames[0].id);
        assert.deepEqual(await found, [gameId]);
        assert.deepEqual(await emptied, [[]]);
        assert.isNull(await join(visitor, openGames[0].id));
    });

    test("send the live games", async ({ assert, cleanup }) => {
        const socket = connect();
        cleanup(() => {
            socket.disconnect();
        });
        const players = [white, black].map(({ value }) => ({ userId: null, guestId: value, username: null }));
        assert.deepEqual(await socket.timeout(2000).emitWithAck("live:listen"), []);

        const updated = once(socket as any, "live:update");
        const gameId = await games.createMatch([players[0], players[1]], 0, { initial: 300, increment: 0 }, false);
        assert.lengthOf(games.getLiveGames(), 0);
        const { playerIndex } = await games.join(gameId, players[0]);
        await games.move(gameId, players[playerIndex!], { from: "e2", to: "e4" });
        const [[liveGame]] = (await updated) as [LiveGame[]];

        assert.equal(liveGame.id, gameId);
        assert.deepEqual(liveGame.lastMove, { from: "e2", to: "e4" });
        assert.equal(liveGame.clock!.runningIndex, 1);
        assert.notInclude(JSON.stringify(liveGame), white.value);

        await games.resign(gameId, players[0]);
        assert.lengthOf(games.getLiveGames(), 0);
    });
});
