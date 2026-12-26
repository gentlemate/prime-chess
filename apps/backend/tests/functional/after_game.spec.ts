import { test } from "@japa/runner";
import games from "#services/games";
import testUtils from "@adonisjs/core/services/test_utils";
import { black, createGame, createUser, post, startGame, stranger, white } from "../helpers.js";

test.group("Rematch", (group) => {
    group.each.setup(() => testUtils.db().truncate());

    test("start a rematch with swapped sides once both players agree", async ({ client, assert }) => {
        const timeControl = { initial: 180, increment: 2 };
        const gameId = await startGame(client, timeControl);
        const early = await post(client, `/games/${gameId}/rematch`, white);
        await post(client, `/games/${gameId}/resign`, white);
        const offered = await post(client, `/games/${gameId}/rematch`, white);
        const repeated = await post(client, `/games/${gameId}/rematch`, white);
        const refused = await post(client, `/games/${gameId}/rematch`, stranger);
        const accepted = await post(client, `/games/${gameId}/rematch`, black);
        const late = await post(client, `/games/${gameId}/rematch`, white);
        const { rematchGameId } = accepted.body();
        const rematch = await post(client, `/games/${rematchGameId}/join`, white);

        early.assertStatus(409);
        refused.assertStatus(403);
        assert.equal(offered.body().rematchOfferIndex, 0);
        assert.isNull(repeated.body().rematchGameId);
        assert.isString(rematchGameId);
        assert.isNull(accepted.body().rematchOfferIndex);
        assert.equal(late.body().rematchGameId, rematchGameId);
        assert.equal(rematch.body().playerIndex, 1);
        assert.isTrue(rematch.body().session.hasStarted);
        assert.deepEqual(rematch.body().state.timeControl, timeControl);
    });

    test("cancel or decline a rematch", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await post(client, `/games/${gameId}/resign`, white);
        await post(client, `/games/${gameId}/rematch`, white);
        const declined = await post(client, `/games/${gameId}/rematch/decline`, black);
        const offered = await post(client, `/games/${gameId}/rematch`, black);

        assert.isNull(declined.body().rematchOfferIndex);
        assert.equal(offered.body().rematchOfferIndex, 1);
        assert.isNull(offered.body().rematchGameId);
    });

    test("keep a rated game rated", async ({ assert }) => {
        const { user: alice } = await createUser("alice");
        const { user: bob } = await createUser("bob");
        const [first, second] = [alice, bob].map(({ id, username }) => ({ userId: id, guestId: null, username }));
        const gameId = await games.createMatch([first, second], 0, { initial: 300, increment: 0 }, true);
        await games.resign(gameId, first);
        await games.offerRematch(gameId, first);
        const { rematchGameId } = await games.offerRematch(gameId, second);
        const { session } = await games.join(rematchGameId!, first);

        assert.isTrue(session.isRated);
        assert.deepEqual(
            session.players.map((player) => player!.rating),
            [1200, 1200],
        );
    });
});

test.group("Chat", (group) => {
    group.each.setup(() => testUtils.db().truncate());

    test("keep the messages for the players only", async ({ client, assert }) => {
        const gameId = await startGame(client);
        const sent = await post(client, `/games/${gameId}/messages`, black, { text: "  <b>Hello</b>  " });
        const refused = await post(client, `/games/${gameId}/messages`, stranger, { text: "Hello" });
        const player = await post(client, `/games/${gameId}/join`, white);
        const spectator = await post(client, `/games/${gameId}/join`, stranger);

        sent.assertStatus(200);
        refused.assertStatus(403);
        assert.containsSubset(player.body().messages, [{ playerIndex: 1, text: "<b>Hello</b>" }]);
        assert.isNull(spectator.body().playerIndex);
        assert.deepEqual(spectator.body().messages, []);
    });

    test("refuse invalid, early and too frequent messages", async ({ client, assert }) => {
        const waitingId = await createGame(client);
        const early = await post(client, `/games/${waitingId}/messages`, white, { text: "Hello" });
        const gameId = await startGame(client);
        const empty = await post(client, `/games/${gameId}/messages`, white, { text: "   " });
        const long = await post(client, `/games/${gameId}/messages`, white, { text: "a".repeat(201) });
        const statuses: number[] = [];

        for (let index = 0; index < 6; index++) {
            const response = await post(client, `/games/${gameId}/messages`, white, { text: `Hello ${index}` });
            statuses.push(response.status());
        }

        early.assertStatus(409);
        empty.assertStatus(422);
        long.assertStatus(422);
        assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
    });
});
