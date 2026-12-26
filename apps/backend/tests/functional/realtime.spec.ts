import { test } from "@japa/runner";
import games from "#services/games";
import type { GameEvent, OpenGame } from "@primechess/types";
import type { ApiClient } from "@japa/api-client";
import { io, type Socket } from "socket.io-client";
import { once } from "node:events";
import { post, white } from "../helpers.js";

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

test.group("Realtime", () => {
    test("send the events of a game to its players", async ({ client, assert, cleanup }) => {
        const { gameId, cookie } = await guestCookies(client);
        const socket = connect(cookie);
        cleanup(() => {
            socket.disconnect();
        });

        assert.isTrue(await listen(socket, gameId));

        const received = once(socket as any, "game:event");
        await post(client, `/games/${gameId}/join`, white);
        const [receivedId, event] = (await received) as [string, GameEvent];

        assert.equal(receivedId, gameId);
        assert.equal(event.event, "player-joined");
        assert.isTrue(event.session.hasStarted);
    });

    test("refuse to send a game to someone who is not a player", async ({ client, assert, cleanup }) => {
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
        assert.isTrue(await games.isPlayer(gameId, { userId: null, guestId: white.value, username: null }));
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
});
