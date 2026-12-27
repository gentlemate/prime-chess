import { test } from "@japa/runner";
import identityConfig from "#config/identity";
import { black, createGame, play, post, startGame, fiveMoves, stranger, white } from "../helpers.js";

test.group("Games", () => {
    test("give an identity to a new guest", async ({ client, assert }) => {
        const response = await client.post("/games/create").json({ variant: 0, timeControl: null, side: "random" });

        response.assertStatus(200);
        assert.isString(response.cookie(identityConfig.guestCookie)?.value);
    });

    test("start the game when the second player joins", async ({ client, assert }) => {
        const gameId = await createGame(client);
        const alone = await post(client, `/games/${gameId}/join`, white);
        const joined = await post(client, `/games/${gameId}/join`, black);

        assert.isFalse(alone.body().session.hasStarted);
        assert.isTrue(joined.body().session.hasStarted);
        assert.equal(joined.body().playerIndex, 1);
    });

    test("give the other side to the opponent when the creator takes the blacks", async ({ client, assert }) => {
        const gameId = await createGame(client, null, black, "black");
        const alone = await post(client, `/games/${gameId}/join`, black);
        const joined = await post(client, `/games/${gameId}/join`, white);
        await play(client, gameId, ["e2e4", "e7e5"]);

        assert.equal(alone.body().playerIndex, 1);
        assert.isFalse(alone.body().session.hasStarted);
        assert.deepEqual(alone.body().session.players, [null, { username: null, rating: null, ratingChange: null }]);
        assert.equal(joined.body().playerIndex, 0);
        assert.isTrue(joined.body().session.hasStarted);
    });

    test("draw the side of the creator", async ({ client, assert }) => {
        const sides = new Set<number>();

        for (let index = 0; index < 60 && sides.size < 2; index++) {
            const response = await post(client, "/games/create", white, {
                variant: 0,
                timeControl: null,
                side: "random",
            });
            sides.add(response.body().playerIndex);
        }

        assert.sameMembers([...sides], [0, 1]);
    });

    test("refuse an invalid side", async ({ client }) => {
        for (const side of ["red", null, undefined]) {
            const response = await post(client, "/games/create", white, { variant: 0, timeControl: null, side });
            response.assertStatus(422);
        }
    });

    test("let a player come back and a third person watch", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await play(client, gameId, ["e2e4", "e7e5"]);
        const back = await post(client, `/games/${gameId}/join`, black);
        const spectator = await post(client, `/games/${gameId}/join`, stranger);
        const refused = await post(client, `/games/${gameId}/move`, stranger, { from: "g1", to: "f3" });

        assert.equal(back.body().playerIndex, 1);
        assert.lengthOf(back.body().state.moves, 2);
        assert.isNull(spectator.body().playerIndex);
        assert.lengthOf(spectator.body().state.moves, 2);
        refused.assertStatus(403);
    });

    test("answer that an unknown game does not exist", async ({ client }) => {
        for (const gameId of ["unknown", "44444444-4444-4444-8444-444444444444"]) {
            const response = await post(client, `/games/${gameId}/join`, white);
            response.assertStatus(404);
        }
    });

    test("refuse a move before the opponent joins", async ({ client }) => {
        const gameId = await createGame(client);
        const response = await post(client, `/games/${gameId}/move`, white, { from: "e2", to: "e4" });

        response.assertStatus(409);
    });

    test("refuse a move when it is not the player's turn", async ({ client }) => {
        const gameId = await startGame(client);
        const response = await post(client, `/games/${gameId}/move`, black, { from: "e7", to: "e5" });

        response.assertStatus(403);
    });

    test("refuse an illegal or invalid move", async ({ client, assert }) => {
        const gameId = await startGame(client);
        for (const move of [{ from: "e2", to: "e5" }, { from: "e2" }, { from: "e2", to: { x: 1 } }, {}]) {
            const response = await post(client, `/games/${gameId}/move`, white, move);
            response.assertStatus(422);
        }
        const response = await post(client, `/games/${gameId}/join`, white);

        assert.lengthOf(response.body().state.moves, 0);
    });

    test("refuse an invalid time control", async ({ client }) => {
        for (const timeControl of [{ initial: 10, increment: 0 }, { initial: 60, increment: 90 }, "5+0"]) {
            const response = await post(client, "/games/create", white, { variant: 0, timeControl, side: "white" });
            response.assertStatus(422);
        }
    });

    test("start the clock of the blacks after the first move", async ({ client, assert }) => {
        const gameId = await startGame(client, { initial: 180, increment: 2 });
        const before = await post(client, `/games/${gameId}/join`, white);
        await play(client, gameId, ["e2e4"]);
        const after = await post(client, `/games/${gameId}/join`, white);

        assert.isNull(before.body().session.clock.runningIndex);
        assert.equal(after.body().session.clock.runningIndex, 1);
        assert.equal(after.body().session.clock.times[0], 180000);

        await post(client, `/games/${gameId}/resign`, white);
    });

    test("end the game when a player resigns", async ({ client, assert }) => {
        const gameId = await startGame(client);
        const response = await post(client, `/games/${gameId}/resign`, white);
        const move = await post(client, `/games/${gameId}/move`, white, { from: "e2", to: "e4" });

        assert.deepEqual(response.body().outcome, { state: "resignation", winner: "b" });
        move.assertStatus(409);
    });

    test("abort a game until both players have moved", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await play(client, gameId, ["e2e4"]);
        const refused = await post(client, `/games/${gameId}/abort`, stranger);
        const response = await post(client, `/games/${gameId}/abort`, black);
        const move = await post(client, `/games/${gameId}/move`, black, { from: "e7", to: "e5" });
        const rematch = await post(client, `/games/${gameId}/rematch`, white);

        refused.assertStatus(403);
        assert.deepEqual(response.body().outcome, { state: "aborted" });
        assert.isNull(response.body().firstMoveTime);
        move.assertStatus(409);
        rematch.assertStatus(409);
    });

    test("refuse to abort once both players have moved", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await play(client, gameId, ["e2e4", "e7e5"]);
        const response = await post(client, `/games/${gameId}/abort`, white);
        const joined = await post(client, `/games/${gameId}/join`, white);

        response.assertStatus(409);
        assert.isNull(joined.body().session.outcome);
    });

    test("refuse a draw offer before five moves each", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await play(client, gameId, fiveMoves.slice(0, -1));
        const early = await post(client, `/games/${gameId}/draw`, white);
        await post(client, `/games/${gameId}/move`, black, { from: "e7", to: "e6" });
        const allowed = await post(client, `/games/${gameId}/draw`, white);

        early.assertStatus(409);
        assert.equal(allowed.body().drawOfferIndex, 0);
    });

    test("end the game when a draw offer is accepted", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await play(client, gameId, fiveMoves);
        const offer = await post(client, `/games/${gameId}/draw`, white);
        const repeated = await post(client, `/games/${gameId}/draw`, white);
        const accepted = await post(client, `/games/${gameId}/draw`, black);

        assert.equal(offer.body().drawOfferIndex, 0);
        assert.isNull(repeated.body().outcome);
        assert.deepEqual(accepted.body().outcome, { state: "draw", reason: "agreement" });
    });

    test("cancel a draw offer when the opponent declines or plays", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await play(client, gameId, fiveMoves);
        await post(client, `/games/${gameId}/draw`, black);
        const declined = await post(client, `/games/${gameId}/draw/decline`, white);
        await post(client, `/games/${gameId}/draw`, black);
        await play(client, gameId, ["c3c4"]);
        const played = await post(client, `/games/${gameId}/join`, white);

        assert.isNull(declined.body().drawOfferIndex);
        assert.isNull(played.body().session.drawOfferIndex);
    });

    test("keep a draw offer when its author plays", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await play(client, gameId, fiveMoves);
        await post(client, `/games/${gameId}/draw`, white);
        await play(client, gameId, ["c3c4"]);
        const response = await post(client, `/games/${gameId}/join`, white);

        assert.equal(response.body().session.drawOfferIndex, 0);
    });

    test("refuse actions from someone who is not a player", async ({ client }) => {
        const gameId = await startGame(client);
        const response = await post(client, `/games/${gameId}/resign`, stranger);
        const unsigned = await client.post(`/games/${gameId}/resign`).withPlainCookie(white.cookie, white.value);

        response.assertStatus(403);
        unsigned.assertStatus(403);
    });

    test("promote to the chosen piece", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await play(client, gameId, ["a2a4", "b7b5", "a4b5", "a7a6", "b5a6", "h7h6", "a6a7", "h6h5"]);
        const response = await post(client, `/games/${gameId}/move`, white, { from: "a7", to: "b8", promotion: "n" });

        response.assertStatus(200);
        assert.equal(response.body().move.promotion, "n");
    });
});
