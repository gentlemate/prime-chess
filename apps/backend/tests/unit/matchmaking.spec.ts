import { test } from "@japa/runner";
import { Matchmaking, type Seeker } from "#services/matchmaking";
import type { MatchRequest } from "@primechess/types";
import type { Identity } from "../../app/types/game.js";

const blitz = { initial: 300, increment: 0 };

const createMatchmaking = (ratings: Record<number, number> = {}) => {
    const found: string[][] = [];
    const matchmaking = new Matchmaking({
        findRating: async (userId) => ratings[userId],
        createGame: async (players: Identity[]) => players.map(({ userId, guestId }) => userId ?? guestId).join("-"),
        notify: (seekerId, gameId) => found.push([seekerId, gameId]),
    });

    return { matchmaking, found };
};

const seek = (id: string, player: number | string, request: Partial<MatchRequest> = {}): Seeker => ({
    id,
    identity: {
        userId: typeof player === "number" ? player : null,
        guestId: typeof player === "string" ? player : null,
        username: null,
    },
    request: { variant: 0, timeControl: blitz, isRated: false, ratingRange: null, ...request },
});

test.group("Matchmaking", () => {
    test("pair the first two players looking for the same game", async ({ assert }) => {
        const { matchmaking, found } = createMatchmaking({ 1: 1200, 2: 1900 });
        await matchmaking.search(seek("a", 1));
        await matchmaking.search(seek("b", 2));
        await matchmaking.search(seek("c", "guest"));

        assert.deepEqual(found, [
            ["a", "1-2"],
            ["b", "1-2"],
        ]);
    });

    test("do not pair different games", async ({ assert }) => {
        const { matchmaking, found } = createMatchmaking();
        await matchmaking.search(seek("a", "x"));
        await matchmaking.search(seek("b", "y", { variant: 1 }));
        await matchmaking.search(seek("c", "z", { timeControl: { initial: 300, increment: 3 } }));

        assert.lengthOf(found, 0);
    });

    test("keep rated and casual games apart", async ({ assert }) => {
        const { matchmaking, found } = createMatchmaking({ 1: 1200, 2: 1250, 3: 1300 });
        await matchmaking.search(seek("a", 1, { isRated: true }));
        await matchmaking.search(seek("b", 2));
        assert.lengthOf(found, 0);

        await matchmaking.search(seek("c", "guest"));
        await matchmaking.search(seek("d", 3, { isRated: true }));

        assert.deepEqual(found, [
            ["b", "2-guest"],
            ["c", "2-guest"],
            ["a", "1-3"],
            ["d", "1-3"],
        ]);
    });

    test("do not pair a player with themselves", async ({ assert }) => {
        const { matchmaking, found } = createMatchmaking({ 1: 1200 });
        await matchmaking.search(seek("a", 1));
        await matchmaking.search(seek("b", 1));
        await matchmaking.search(seek("c", "x"));
        await matchmaking.search(seek("d", "x"));

        assert.deepEqual(found, [
            ["a", "1-x"],
            ["c", "1-x"],
            ["b", "1-x"],
            ["d", "1-x"],
        ]);
    });

    test("respect the rating range of both players", async ({ assert }) => {
        const { matchmaking, found } = createMatchmaking({ 1: 1200, 2: 1350, 3: 1290 });
        await matchmaking.search(seek("a", 1, { ratingRange: 100 }));
        await matchmaking.search(seek("b", 2));
        await matchmaking.search(seek("c", "guest", { variant: 1 }));

        assert.lengthOf(found, 0);
        matchmaking.cancel("b");
        await matchmaking.search(seek("d", 3, { ratingRange: 200 }));

        assert.deepEqual(found, [
            ["a", "1-3"],
            ["d", "1-3"],
        ]);
    });

    test("forget a player who stops searching", async ({ assert }) => {
        const { matchmaking, found } = createMatchmaking({ 1: 1200 });
        const searching = matchmaking.search(seek("a", 1));
        matchmaking.cancel("a");
        await searching;
        await matchmaking.search(seek("b", "x"));
        matchmaking.cancel("b");
        await matchmaking.search(seek("c", "y"));

        assert.lengthOf(found, 0);
    });

    test("let a player accept an open game", async ({ assert }) => {
        const { matchmaking, found } = createMatchmaking({ 1: 1200, 2: 1250, 3: 1500 });
        const identify = (player: number | string) => seek("", player).identity;
        await matchmaking.search(seek("a", 1, { isRated: true, ratingRange: 100 }));
        const [openGame] = matchmaking.getOpenGames();

        assert.equal(openGame.rating, 1200);
        assert.lengthOf(matchmaking.getOpenGames(identify(1)), 0);
        assert.lengthOf(matchmaking.getOpenGames(identify(2)), 1);
        assert.isNull(await matchmaking.join(openGame.id, "b", identify("guest")));
        assert.isNull(await matchmaking.join(openGame.id, "c", identify(3)));
        assert.isNull(await matchmaking.join(openGame.id, "d", identify(1)));
        assert.lengthOf(matchmaking.getOpenGames(), 1);

        const joined = await Promise.all([
            matchmaking.join(openGame.id, "e", identify(2)),
            matchmaking.join(openGame.id, "f", identify(2)),
        ]);
        assert.sameMembers(joined, ["1-2", null]);
        assert.deepEqual(found, [["a", "1-2"]]);
        assert.lengthOf(matchmaking.getOpenGames(), 0);
    });
});
