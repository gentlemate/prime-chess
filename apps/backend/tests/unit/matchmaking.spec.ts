import { test } from "@japa/runner";
import { Matchmaking, type Seeker } from "#services/matchmaking";
import type { MatchRequest } from "@primechess/types";
import type { Identity } from "../../app/types/game.js";

const blitz = { initial: 300, increment: 0 };

const createMatchmaking = () => {
    const found: string[][] = [];
    const matchmaking = new Matchmaking({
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
    request: { variant: 0, timeControl: blitz, ...request },
});

test.group("Matchmaking", () => {
    test("pair the first two players looking for the same game", async ({ assert }) => {
        const { matchmaking, found } = createMatchmaking();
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

    test("do not pair a player with themselves", async ({ assert }) => {
        const { matchmaking, found } = createMatchmaking();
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

    test("forget a player who stops searching", async ({ assert }) => {
        const { matchmaking, found } = createMatchmaking();
        await matchmaking.search(seek("a", 1));
        matchmaking.cancel("a");
        await matchmaking.search(seek("b", "x"));
        matchmaking.cancel("b");
        await matchmaking.search(seek("c", "y"));

        assert.lengthOf(found, 0);
    });

    test("let a player accept an open game", async ({ assert }) => {
        const { matchmaking, found } = createMatchmaking();
        const identify = (player: number | string) => seek("", player).identity;
        await matchmaking.search(seek("a", 1));
        const [openGame] = matchmaking.getOpenGames();

        assert.lengthOf(matchmaking.getOpenGames(identify(1)), 0);
        assert.lengthOf(matchmaking.getOpenGames(identify(2)), 1);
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
