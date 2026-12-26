import Game from "#models/game";
import games from "#services/games";
import { ratings } from "#services/players";
import { test } from "@japa/runner";
import { DateTime } from "luxon";
import { setTimeout } from "node:timers/promises";
import { GameService } from "#services/game_service";
import testUtils from "@adonisjs/core/services/test_utils";
import { GameRepository } from "#services/game_repository";
import type { Identity } from "../../app/types/game.js";
import { black, createGame, createUser, play, post, startGame, white } from "../helpers.js";

const restart = () => new GameService(new GameRepository(ratings), { broadcast: () => {}, sendToPlayers: () => {} });

const named = (username: string | null) => ({ username, rating: null, ratingChange: null });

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
        assert.deepEqual(joined.body().session.players, [named("alice"), named(null)]);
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

    test("resume a game after a restart without counting the downtime", async ({ client, assert, cleanup }) => {
        const { user, player } = await createUser("alice");
        const alice: Identity = { userId: user.id, guestId: null, username: user.username };
        const gameId = await startGame(client, { initial: 180, increment: 0 }, [player, black]);
        await play(client, gameId, ["e2e4", "e7e5"], [player, black]);
        await setTimeout(400);

        const service = restart();
        cleanup(async () => {
            await service.resign(gameId, guest);
        });
        cleanup(async () => {
            await games.resign(gameId, alice);
        });
        const [first, second] = await Promise.all([service.join(gameId, alice), service.join(gameId, guest)]);
        const move = await service.move(gameId, alice, { from: "g1", to: "f3" });
        const game = await Game.findOrFail(gameId);

        assert.lengthOf(first.state.moves, 2);
        assert.equal(second.playerIndex, 1);
        assert.deepEqual(first.session.players, [named("alice"), named(null)]);
        assert.equal(first.session.clock!.runningIndex, 0);
        assert.isAbove(first.session.clock!.times[0], 179900);
        assert.equal(move.ply, 3);
        assert.lengthOf(game.moves, 3);
        assert.isTrue(game.moves.every(({ time }) => time !== null));
    });

    test("keep the free side after a restart", async ({ client, assert }) => {
        const { user, player } = await createUser("alice");
        const gameId = await createGame(client, null, player, "black");
        const service = restart();
        const back = await service.join(gameId, { userId: user.id, guestId: null, username: "alice" });
        const joined = await service.join(gameId, guest);
        const game = await Game.findOrFail(gameId);

        assert.equal(back.playerIndex, 1);
        assert.isFalse(back.session.hasStarted);
        assert.equal(joined.playerIndex, 0);
        assert.isTrue(joined.session.hasStarted);
        assert.equal(game.blackUserId, user.id);
        assert.equal(game.whiteGuestId, black.value);
        assert.isNotNull(game.startedAt);
    });

    test("keep the result after a restart", async ({ client, assert }) => {
        const { user, player } = await createUser("alice");
        const gameId = await startGame(client, { initial: 180, increment: 0 }, [player, black]);
        await play(client, gameId, ["e2e4"], [player, black]);
        await post(client, `/games/${gameId}/resign`, player);
        const { session } = await restart().join(gameId, { userId: user.id, guestId: null, username: "alice" });

        assert.deepEqual(session.outcome, { state: "resignation", winner: "b" });
        assert.isNull(session.clock!.runningIndex);
    });

    test("delete the games nobody joined after a day", async ({ client, assert }) => {
        const { player } = await createUser("alice");
        const waitingId = await createGame(client, null, player);
        const recentId = await createGame(client, null, player);
        const startedId = await startGame(client, null, [player, black]);
        const old = { createdAt: DateTime.now().minus({ hours: 25 }).toSQL()! };
        await Game.query().whereIn("id", [waitingId, startedId]).update(old);
        await restart().cleanUp();

        assert.isNull(await Game.find(waitingId));
        assert.isNotNull(await Game.find(recentId));
        assert.isNotNull(await Game.find(startedId));
    });

    test("forget the idle games between guests", async ({ client, assert }) => {
        const gameId = await startGame(client);
        await games.cleanUp(Date.now() + 25 * 60 * 60 * 1000);
        const response = await post(client, `/games/${gameId}/join`, white);

        response.assertStatus(404);
        assert.isNull(await games.getRole(gameId, guest));
    });

    test("tell players from spectators", async ({ client, assert }) => {
        const gameId = await startGame(client);
        const unjoinedId = await createGame(client);
        const other = { ...guest, guestId: crypto.randomUUID() };

        assert.equal(await games.getRole(gameId, guest), "player");
        assert.equal(await games.getRole(gameId, other), "spectator");
        assert.isNull(await games.getRole(unjoinedId, other));
    });
});
