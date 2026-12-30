import Game from "#models/game";
import games from "#services/games";
import { DateTime } from "luxon";
import { test } from "@japa/runner";
import Rating from "#models/rating";
import { setTimeout } from "node:timers/promises";
import type User from "#models/user";
import testUtils from "@adonisjs/core/services/test_utils";
import { ChessVariant, type TimeControl } from "@primechess/types";
import type { Identity } from "../../app/types/game.js";
import { black, createUser, play, startGame, stranger } from "../helpers.js";

const identify = ({ id, username }: User): Identity => ({ userId: id, guestId: null, username });

const blitz = { initial: 300, increment: 0 };

const startMatch = async (first: User, second: User, isRated: boolean = true, timeControl: TimeControl = blitz) => {
    const players = [identify(first), identify(second)] as [Identity, Identity];
    const gameId = await games.createMatch(players, 0, timeControl, isRated);
    const { playerIndex } = await games.join(gameId, players[0]);

    return { gameId, sides: playerIndex === 0 ? players : [...players].reverse() };
};

const playMoves = async (gameId: string, sides: Identity[], moves: string[]) => {
    for (const [index, move] of moves.entries()) {
        await games.move(gameId, sides[index % 2], { from: move.slice(0, 2), to: move.slice(2) });
    }
};

test.group("Players", (group) => {
    group.each.setup(() => testUtils.db().truncate());

    test("show the profile of a new player", async ({ client, assert }) => {
        await createUser("alice");
        const response = await client.get("/players/ALICE");
        const unknown = await client.get("/players/nobody");

        response.assertStatus(200);
        unknown.assertStatus(404);
        assert.equal(response.body().username, "alice");
        assert.deepEqual(response.body().ratings.blitz, { value: 1200, isProvisional: true, gameCount: 0 });
        assert.deepEqual(response.body().results, { won: 0, drawn: 0, lost: 0 });
        assert.notProperty(response.body(), "email");
    });

    test("list the finished games page by page", async ({ client, assert }) => {
        const { player } = await createUser("alice");
        const mate = await startGame(client, blitz, [player, black]);
        await play(client, mate, ["f2f3", "e7e5", "g2g4", "d8h4"], [player, black]);
        const lost = await startGame(client, null, [black, player]);
        await play(client, lost, ["e2e4", "e7e5", "g1f3"], [black, player]);
        await games.resign(lost, { userId: null, guestId: black.value, username: null });
        const ongoing = await startGame(client, null, [player, stranger]);
        await play(client, ongoing, ["e2e4", "e7e5"], [player, stranger]);
        const unplayed = await startGame(client, null, [player, stranger]);
        await games.resign(unplayed, { userId: null, guestId: stranger.value, username: null });

        const first = await client.get("/players/alice/games").qs({ page: 1, perPage: 1 });
        const second = await client.get("/players/alice/games").qs({ page: 2, perPage: 1 });
        const profile = await client.get("/players/alice");
        const invalid = await client.get("/players/alice/games").qs({ page: 0 });

        assert.equal(first.body().total, 2);
        assert.containsSubset(first.body().games, [
            { id: lost, playerIndex: 1, end: { state: "resignation", winner: "b" }, moveCount: 2, timeControl: null },
        ]);
        assert.containsSubset(second.body().games, [
            { id: mate, playerIndex: 0, end: { state: "checkmate", winner: "b" }, moveCount: 2, timeControl: blitz },
        ]);
        assert.isNull(first.body().games[0].players[0].username);
        assert.deepEqual(profile.body().results, { won: 1, drawn: 0, lost: 1 });
        assert.deepEqual(profile.body().activity, [{ date: new Date().toISOString().slice(0, 10), count: 2 }]);
        invalid.assertStatus(422);
    });

    test("filter and sort the finished games", async ({ client, assert }) => {
        const { user: alice, player } = await createUser("alice");
        const { user: bob } = await createUser("bob_b");
        const { user: carol } = await createUser("carol");
        const mate = ["f2f3", "e7e5", "g2g4", "d8h4"];
        const rated = await startMatch(alice, bob);
        await playMoves(rated.gameId, rated.sides, mate);
        const slow = await startMatch(alice, carol, false, { initial: 600, increment: 0 });
        await playMoves(slow.gameId, slow.sides, ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4"]);
        await games.resign(slow.gameId, identify(carol));
        const unlimited = await startGame(client, null, [player, black]);
        await play(client, unlimited, mate, [player, black]);
        await Game.query()
            .where("id", rated.gameId)
            .update({ endedAt: DateTime.utc().minus({ days: 10 }).toSQL() });

        const list = async (filters: object) => {
            const response = await client.get("/players/alice/games").qs(filters);
            response.assertStatus(200);
            const { games: found, total } = response.body();
            assert.equal(total, found.length);
            return found.map(({ id }: { id: string }) => id);
        };

        assert.deepEqual(await list({}), [unlimited, slow.gameId, rated.gameId]);
        assert.deepEqual(await list({ opponent: "B_" }), [rated.gameId]);
        assert.deepEqual(await list({ opponent: "alice" }), []);
        assert.deepEqual(await list({ sort: "date", direction: "asc" }), [rated.gameId, slow.gameId, unlimited]);
        assert.deepEqual(await list({ sort: "opponent", direction: "asc" }), [rated.gameId, slow.gameId, unlimited]);
        assert.deepEqual(await list({ sort: "speed", direction: "desc" }), [slow.gameId, rated.gameId, unlimited]);
        assert.equal((await list({ sort: "moves", direction: "desc" }))[0], slow.gameId);
        assert.equal((await list({ sort: "result", direction: "desc" }))[0], slow.gameId);
        assert.equal((await list({ sort: "rating", direction: "asc" }))[0], rated.gameId);
        assert.lengthOf(await list({ sort: "color", direction: "asc" }), 3);
        (await client.get("/players/alice/games").qs({ sort: "id" })).assertStatus(422);
    });

    test("filter the finished games by variant", async ({ client, assert }) => {
        const { user: alice } = await createUser("alice");
        const { user: bob } = await createUser("bob");
        const standard = await startMatch(alice, bob);
        await playMoves(standard.gameId, standard.sides, ["f2f3", "e7e5", "g2g4", "d8h4"]);
        const players = [identify(alice), identify(bob)] as [Identity, Identity];
        const random = await games.createMatch(players, ChessVariant.FischerRandom, blitz, false);
        const { playerIndex } = await games.join(random, players[0]);
        await playMoves(random, playerIndex === 0 ? players : [...players].reverse(), ["e2e4", "e7e5"]);
        await games.resign(random, players[0]);

        const list = async (filters: object) => {
            const response = await client.get("/players/alice/games").qs(filters);
            response.assertStatus(200);
            assert.equal(response.body().total, response.body().games.length);
            return response.body().games.map(({ id }: { id: string }) => id);
        };

        assert.sameMembers(await list({}), [random, standard.gameId]);
        assert.deepEqual(await list({ variant: ChessVariant.Standard }), [standard.gameId]);
        assert.deepEqual(await list({ variant: ChessVariant.FischerRandom }), [random]);
        (await client.get("/players/alice/games").qs({ variant: 5 })).assertStatus(422);
    });

    test("give the rated games of each speed as statistics", async ({ client, assert }) => {
        const { user: alice } = await createUser("alice");
        const { user: bob } = await createUser("bob");
        const first = await startMatch(alice, bob);
        await playMoves(first.gameId, first.sides, ["f2f3", "e7e5", "g2g4", "d8h4"]);
        const second = await startMatch(alice, bob, true, { initial: 60, increment: 0 });
        await playMoves(second.gameId, second.sides, ["e2e4", "e7e5"]);
        await games.resign(second.gameId, identify(alice));
        const casual = await startMatch(alice, bob, false);
        await playMoves(casual.gameId, casual.sides, ["f2f3", "e7e5", "g2g4", "d8h4"]);

        const response = await client.get("/players/alice/statistics");
        const profile = await client.get("/players/alice");
        const unknown = await client.get("/players/nobody/statistics");
        const { games: rated, loadedAt } = response.body();
        const isWhite = first.sides[0].userId === alice.id;

        response.assertStatus(200);
        unknown.assertStatus(404);
        assert.isNotNull(loadedAt);
        assert.lengthOf(rated.blitz, 1);
        assert.lengthOf(rated.bullet, 1);
        assert.lengthOf(rated.rapid, 0);
        assert.lengthOf(rated.classical, 0);
        assert.containsSubset(rated.blitz[0], { playerIndex: isWhite ? 0 : 1, result: isWhite ? "lost" : "won" });
        assert.equal(rated.bullet[0].result, "lost");
        assert.equal(rated.blitz[0].opening, "Barnes Opening");
        assert.equal(rated.bullet[0].opening, "King's Pawn Game");
        assert.equal(rated.blitz[0].rating, profile.body().ratings.blitz.value);
        assert.equal(rated.blitz[0].rating - rated.blitz[0].ratingChange, 1200);
    });

    test("let anyone review a finished game only", async ({ client, assert }) => {
        const { player } = await createUser("alice");
        const gameId = await startGame(client, blitz, [player, black]);
        await play(client, gameId, ["f2f3", "e7e5"], [player, black]);
        const ongoing = await client.get(`/games/${gameId}`);
        await play(client, gameId, ["g2g4", "d8h4"], [player, black]);
        const finished = await client.get(`/games/${gameId}`);

        ongoing.assertStatus(404);
        finished.assertStatus(200);
        assert.lengthOf(finished.body().state.moves, 4);
        assert.lengthOf(finished.body().moveTimes, 4);
        assert.equal(finished.body().players[0].username, "alice");
        assert.notProperty(finished.body().players[1], "guestId");
    });

    test("keep the final times of a game lost on time", async ({ client, assert }) => {
        const { user: alice } = await createUser("alice");
        const { user: bob } = await createUser("bob");
        const { gameId, sides } = await startMatch(alice, bob, false, { initial: 1, increment: 0 });
        await playMoves(gameId, sides, ["e2e4", "e7e5"]);
        await setTimeout(1200);
        const response = await client.get(`/games/${gameId}`);
        const { state, moveTimes, finalTimes } = response.body();

        assert.deepEqual(state.outcome, { state: "timeout", winner: "b" });
        assert.equal(moveTimes[0], 1000);
        assert.deepEqual(finalTimes, [0, moveTimes[1]]);
    });

    test("update the ratings once when a rated game ends", async ({ client, assert }) => {
        const { user: alice } = await createUser("alice");
        const { user: bob } = await createUser("bob");
        const { gameId, sides } = await startMatch(alice, bob);
        await playMoves(gameId, sides, ["f2f3", "e7e5", "g2g4", "d8h4"]);
        const { session } = await games.join(gameId, sides[0]);
        const [loser, winner] = session.players;
        const game = await Game.findOrFail(gameId);
        await game.merge({ updatedAt: game.updatedAt }).save();
        const profile = await client.get(`/players/${winner!.username}`);
        const ranking = await client.get("/rankings/blitz");
        const otherRanking = await client.get("/rankings/bullet");
        const invalid = await client.get("/rankings/slow");

        assert.isTrue(session.isRated);
        assert.equal(winner!.rating, 1200);
        assert.isAbove(winner!.ratingChange!, 0);
        assert.equal(loser!.ratingChange, -winner!.ratingChange!);
        assert.equal(game.blackRatingChange, winner!.ratingChange);
        assert.lengthOf(await Rating.all(), 2);
        assert.equal(profile.body().ratings.blitz.value, 1200 + winner!.ratingChange!);
        assert.deepEqual(
            profile.body().ratingHistory.blitz.map(({ value }: { value: number }) => value),
            [1200 + winner!.ratingChange!],
        );
        assert.deepEqual(
            ranking.body().players.map(({ username }: { username: string }) => username),
            [winner!.username, loser!.username],
        );
        assert.lengthOf(otherRanking.body().players, 0);
        invalid.assertStatus(422);
    });

    test("do not rate a game that barely started, a casual game or a friend's game", async ({ client, assert }) => {
        const { user: alice, player: first } = await createUser("alice");
        const { user: bob, player: second } = await createUser("bob");
        const short = await startMatch(alice, bob);
        await playMoves(short.gameId, short.sides, ["e2e4"]);
        await games.resign(short.gameId, short.sides[1]);
        const casual = await startMatch(alice, bob, false);
        await playMoves(casual.gameId, casual.sides, ["e2e4", "e7e5"]);
        const friendly = await startGame(client, blitz, [first, second]);
        await play(client, friendly, ["f2f3", "e7e5", "g2g4", "d8h4"], [first, second]);
        const { session } = await games.join(casual.gameId, casual.sides[0]);
        await games.resign(casual.gameId, casual.sides[0]);

        assert.isFalse(session.isRated);
        assert.lengthOf(await Rating.all(), 0);
    });

    test("rate games that end at the same time", async ({ assert }) => {
        const { user: alice } = await createUser("alice");
        const { user: bob } = await createUser("bob");
        const matches = await Promise.all([1, 2, 3].map(() => startMatch(alice, bob)));
        await Promise.all(matches.map(({ gameId, sides }) => playMoves(gameId, sides, ["e2e4", "e7e5"])));
        await Promise.all(matches.map(({ gameId, sides }) => games.resign(gameId, sides[0])));
        const ratings = await Rating.all();

        assert.deepEqual(
            ratings.map(({ gameCount }) => gameCount),
            [3, 3],
        );
    });
});
