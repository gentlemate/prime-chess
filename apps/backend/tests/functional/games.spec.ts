import { test } from "@japa/runner";
import type { ApiClient } from "@japa/api-client";

const post = (client: ApiClient, path: string, uid: string, body: object = {}) =>
    client.post(`/games/${path}`).header("x-uid", uid).json(body);

const createGame = async (client: ApiClient, timeControl: object | null = null): Promise<string> => {
    const response = await post(client, "create", "white", { variant: 0, timeControl });
    return response.body().gameId;
};

const startGame = async (client: ApiClient, timeControl: object | null = null): Promise<string> => {
    const gameId = await createGame(client, timeControl);
    await post(client, `${gameId}/join`, "black");
    return gameId;
};

test.group("Games", () => {
    test("start the game when the second player joins", async ({ client, assert }) => {
        const gameId = await createGame(client);
        const alone = await post(client, `${gameId}/join`, "white");
        const joined = await post(client, `${gameId}/join`, "black");

        assert.isFalse(alone.body().session.hasStarted);
        assert.isTrue(joined.body().session.hasStarted);
        assert.equal(joined.body().playerIndex, 1);
    });

    test("refuse an invalid time control", async ({ client }) => {
        for (const timeControl of [{ initial: 10, increment: 0 }, { initial: 60, increment: 90 }, "5+0"]) {
            const response = await post(client, "create", "white", { variant: 0, timeControl });
            response.assertStatus(422);
        }
    });

    test("start the clock of the blacks after the first move", async ({ client, assert }) => {
        const gameId = await startGame(client, { initial: 180, increment: 2 });
        const before = await post(client, `${gameId}/join`, "white");
        await post(client, `${gameId}/move`, "white", { from: "e2", to: "e4" });
        const after = await post(client, `${gameId}/join`, "white");

        assert.isNull(before.body().session.clock.runningIndex);
        assert.equal(after.body().session.clock.runningIndex, 1);
        assert.equal(after.body().session.clock.times[0], 180000);

        await post(client, `${gameId}/resign`, "white");
    });

    test("end the game when a player resigns", async ({ client, assert }) => {
        const gameId = await startGame(client);
        const response = await post(client, `${gameId}/resign`, "white");
        const move = await post(client, `${gameId}/move`, "white", { from: "e2", to: "e4" });

        assert.deepEqual(response.body().outcome, { state: "resignation", winner: "b" });
        move.assertStatus(409);
    });

    test("end the game when a draw offer is accepted", async ({ client, assert }) => {
        const gameId = await startGame(client);
        const offer = await post(client, `${gameId}/draw`, "white");
        const repeated = await post(client, `${gameId}/draw`, "white");
        const accepted = await post(client, `${gameId}/draw`, "black");

        assert.equal(offer.body().drawOfferIndex, 0);
        assert.isNull(repeated.body().outcome);
        assert.deepEqual(accepted.body().outcome, { state: "draw", reason: "agreement" });
    });

    test("cancel a draw offer when the opponent declines or plays", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await post(client, `${gameId}/draw`, "black");
        const declined = await post(client, `${gameId}/draw/decline`, "white");
        await post(client, `${gameId}/draw`, "black");
        await post(client, `${gameId}/move`, "white", { from: "e2", to: "e4" });
        const played = await post(client, `${gameId}/join`, "white");

        assert.isNull(declined.body().drawOfferIndex);
        assert.isNull(played.body().session.drawOfferIndex);
    });

    test("keep a draw offer when its author plays", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await post(client, `${gameId}/draw`, "white");
        await post(client, `${gameId}/move`, "white", { from: "e2", to: "e4" });
        const response = await post(client, `${gameId}/join`, "white");

        assert.equal(response.body().session.drawOfferIndex, 0);
    });

    test("refuse actions from someone who is not a player", async ({ client }) => {
        const gameId = await startGame(client);
        const response = await post(client, `${gameId}/resign`, "stranger");

        response.assertStatus(403);
    });

    test("promote to the chosen piece", async ({ client, assert }) => {
        const gameId = await startGame(client);
        const moves = ["a2a4", "b7b5", "a4b5", "a7a6", "b5a6", "h7h6", "a6a7", "h6h5"];
        for (const [index, move] of moves.entries()) {
            const uid = index % 2 === 0 ? "white" : "black";
            await post(client, `${gameId}/move`, uid, { from: move.slice(0, 2), to: move.slice(2) });
        }
        const response = await post(client, `${gameId}/move`, "white", { from: "a7", to: "b8", promotion: "n" });

        response.assertStatus(200);
        assert.equal(response.body().move.promotion, "n");
    });
});
