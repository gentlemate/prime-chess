import Game from "#models/game";
import games from "#services/games";
import { test } from "@japa/runner";
import testUtils from "@adonisjs/core/services/test_utils";
import type { Identity } from "../../app/types/game.js";
import { black, createUser, play, post, startGame, white } from "../helpers.js";

const guest: Identity = { userId: null, guestId: black.value, username: null };

test.group("Saved games", (group) => {
    group.each.setup(() => testUtils.db().truncate());

    test("do not save a game between guests", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await play(client, gameId, ["e2e4"]);

        assert.isNull(await Game.find(gameId));
    });

    test("save the game of a user against a guest", async ({ client, assert }) => {
        const { user, player } = await createUser("alice");
        const gameId = await startGame(client, { initial: 180, increment: 2 }, [player, black]);
        await play(client, gameId, ["e2e4", "e7e5"], [player, black]);
        const joined = await post(client, `/games/${gameId}/join`, player);
        await post(client, `/games/${gameId}/resign`, black);

        const game = await Game.findOrFail(gameId);
        assert.deepEqual(joined.body().session.players, [{ username: "alice" }, { username: null }]);
        assert.equal(game.whiteUserId, user.id);
        assert.isNull(game.blackUserId);
        assert.deepEqual([game.status, game.winner], ["resignation", "w"]);
        assert.deepEqual(
            game.moves.map(({ from, to, algebraic }) => [from, to, algebraic]),
            [
                ["e2", "e4", "e4"],
                ["e7", "e5", "e5"],
            ],
        );
        assert.equal(game.moves[0].time, 180000);
        assert.closeTo(game.moves[1].time!, 182000, 1000);
        assert.isNotNull(game.startedAt);
        assert.isNotNull(game.endedAt);
    });

    test("save a guest's game once a user joins", async ({ client, assert }) => {
        const { user, player } = await createUser("bob");
        const gameId = await startGame(client, null, [white, player]);
        const game = await Game.findOrFail(gameId);

        assert.isNull(game.whiteUserId);
        assert.equal(game.blackUserId, user.id);
    });

    test("let a guest finish their game after logging in", async ({ client, assert }) => {
        const { player } = await createUser("bob");
        const gameId = await startGame(client);
        const response = await post(client, `/games/${gameId}/join`, white).withEncryptedCookie(
            player.cookie,
            player.value,
        );

        assert.equal(response.body().playerIndex, 0);
        assert.isNull(await Game.find(gameId));
    });

    test("save how the game ended on the board", async ({ client, assert }) => {
        const { player } = await createUser("alice");
        const gameId = await startGame(client, null, [player, black]);
        await play(client, gameId, ["f2f3", "e7e5", "g2g4", "d8h4"], [player, black]);
        const game = await Game.findOrFail(gameId);

        assert.deepEqual([game.status, game.winner], ["checkmate", "b"]);
    });

    test("only let the players listen to a game", async ({ client, assert }) => {
        const gameId = await startGame(client);

        assert.isTrue(await games.isPlayer(gameId, guest));
        assert.isFalse(await games.isPlayer(gameId, { ...guest, guestId: crypto.randomUUID() }));
    });
});
