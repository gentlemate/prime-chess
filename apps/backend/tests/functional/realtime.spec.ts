import { test } from "@japa/runner";
import games from "#services/games";
import type { GameEvent } from "@primechess/types";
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
});
