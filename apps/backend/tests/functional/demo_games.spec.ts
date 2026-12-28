import Game from "#models/game";
import User from "#models/user";
import { test } from "@japa/runner";
import { demoEmailDomain } from "#services/demo_games";
import lichess, { convertGame } from "#services/lichess";
import testUtils from "@adonisjs/core/services/test_utils";

const operaGame =
    "1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#";

const lichessGames = [
    { moves: operaGame, result: "1-0", termination: "Normal" },
    { moves: "1. f3 e5 2. g4 Qh4#", result: "0-1", termination: "Normal" },
    { moves: "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6", result: "0-1", termination: "Time forfeit" },
    { moves: "1. d4 d5 2. c4 e6 3. Nc3 Nf6", result: "1/2-1/2", termination: "Normal" },
].map((game) => convertGame(game)!);

test.group("Demo games", (group) => {
    group.each.setup(() => testUtils.db().truncate());
    group.setup(() => {
        const { getFirstGames } = lichess;
        lichess.getFirstGames = async (count) =>
            Array.from({ length: count }, (_, index) => lichessGames[index % lichessGames.length]);

        return () => {
            lichess.getFirstGames = getFirstGames;
        };
    });

    test("create the demo players only once", async ({ client, assert }) => {
        await testUtils.db().seed();
        const gameCount = (await Game.all()).length;
        await testUtils.db().seed();
        const ranking = await client.get("/rankings/blitz");

        const players = await User.query().whereLike("email", `%${demoEmailDomain}`);

        assert.lengthOf(players, 20);
        assert.isTrue(players.every(({ username }) => /^[a-zA-Z0-9_-]{3,20}$/.test(username)));
        assert.equal(gameCount, 300);
        assert.lengthOf(await Game.all(), gameCount);
        assert.isAbove(ranking.body().players.length, 10);
    });
});
