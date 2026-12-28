import Game from "#models/game";
import User from "#models/user";
import { test } from "@japa/runner";
import { chess } from "@primechess/chess-lib";
import type { StoredMove } from "../../app/types/game.js";
import { demoEmailDomain } from "#services/demo_games";
import lichess, { convertGame } from "#services/lichess";
import testUtils from "@adonisjs/core/services/test_utils";
import { speedCategories, type Profile } from "@primechess/types";

const account = { username: "alice", email: "alice@example.com", password: "password123", startingRating: 1200 };

const operaGame =
    "1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#";

const lichessGames = [
    { moves: operaGame, result: "1-0", termination: "Normal" },
    { moves: "1. f3 e5 2. g4 Qh4#", result: "0-1", termination: "Normal" },
    { moves: "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6", result: "0-1", termination: "Time forfeit" },
    { moves: "1. d4 d5 2. c4 e6 3. Nc3 Nf6", result: "1/2-1/2", termination: "Normal" },
].map((game) => convertGame(game)!);

const replay = (moves: StoredMove[]) => {
    const game = chess.new();
    const isLegal = moves.every(({ from, to, promotion }) => game.tryMove(from, to, promotion ?? undefined));

    return isLegal ? game.getStatus() : null;
};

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

    test("fill a new account with a year of rated games", async ({ client, assert }) => {
        await testUtils.db().seed();
        const response = await client.post("/auth/register").json({ ...account, hasDemoGames: true });
        const profile: Profile = (await client.get("/players/alice")).body();
        const { id } = response.body().account;
        const games = await Game.query().where("whiteUserId", id).orWhere("blackUserId", id).orderBy("endedAt");

        response.assertStatus(200);
        assert.lengthOf(games, 100);
        assert.equal(
            speedCategories.reduce((sum, category) => sum + profile.ratings[category].gameCount, 0),
            100,
        );
        assert.isTrue(games.every(({ startedAt }) => startedAt!.toISO()! > profile.createdAt));
        assert.isTrue(games.every(({ endedAt }) => endedAt!.toMillis() < Date.now()));

        for (const category of speedCategories) {
            assert.equal(profile.ratingHistory[category].at(-1)?.value, profile.ratings[category].value);
        }

        for (const { moves, status, winner } of games) {
            const result = replay(moves);
            assert.isNotNull(result);
            if (status === "checkmate") assert.deepEqual(result, { state: status, winner: winner! });
        }
    });

    test("leave an account empty without the option or the demo players", async ({ client, assert }) => {
        const early = await client.post("/auth/register").json({ ...account, hasDemoGames: true });
        await testUtils.db().seed();
        const plain = await client
            .post("/auth/register")
            .json({ ...account, username: "bob", email: "bob@example.com" });
        const profiles = await Promise.all(["alice", "bob"].map((username) => client.get(`/players/${username}`)));

        early.assertStatus(200);
        plain.assertStatus(200);
        assert.isTrue(profiles.every((profile) => profile.body().results.won === 0));
        assert.isTrue(profiles.every((profile) => profile.body().ratings.blitz.gameCount === 0));
    });
});
