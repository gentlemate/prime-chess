import Game from "#models/game";
import games from "#services/games";
import { test } from "@japa/runner";
import Rating from "#models/rating";
import type User from "#models/user";
import testUtils from "@adonisjs/core/services/test_utils";
import type { Identity } from "../../app/types/game.js";
import { createUser, play, startGame } from "../helpers.js";

const identify = ({ id, username }: User): Identity => ({ userId: id, guestId: null, username });

const blitz = { initial: 300, increment: 0 };

const startMatch = async (first: User, second: User, isRated: boolean = true) => {
    const players = [identify(first), identify(second)] as [Identity, Identity];
    const gameId = await games.createMatch(players, 0, blitz, isRated);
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

    test("update the ratings once when a rated game ends", async ({ assert }) => {
        const { user: alice } = await createUser("alice");
        const { user: bob } = await createUser("bob");
        const { gameId, sides } = await startMatch(alice, bob);
        await playMoves(gameId, sides, ["f2f3", "e7e5", "g2g4", "d8h4"]);
        const { session } = await games.join(gameId, sides[0]);
        const [loser, winner] = session.players;
        const game = await Game.findOrFail(gameId);
        await game.merge({ updatedAt: game.updatedAt }).save();
        const ratings = await Rating.all();

        assert.isTrue(session.isRated);
        assert.equal(winner!.rating, 1200);
        assert.isAbove(winner!.ratingChange!, 0);
        assert.equal(loser!.ratingChange, -winner!.ratingChange!);
        assert.equal(game.blackRatingChange, winner!.ratingChange);
        assert.sameMembers(
            ratings.map(({ value }) => Math.round(value)),
            [1200 - winner!.ratingChange!, 1200 + winner!.ratingChange!],
        );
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
