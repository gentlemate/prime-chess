import { test } from "@japa/runner";
import { convertGame } from "#services/lichess";

const convert = (moves: string, result: string, termination: string = "Normal") =>
    convertGame({ moves: `${moves} ${result}`, result, termination });

test.group("Lichess", () => {
    test("read the moves and the opening of a game", ({ assert }) => {
        const game = convert("1. e4 { [%clk 0:03:00] } e5 2. Ng1f3 Nc6 3. Bb5 a6 4. O-O", "0-1");

        assert.deepEqual(
            game!.moves.map(({ from, to, algebraic }) => [from, to, algebraic]),
            [
                ["e2", "e4", "e4"],
                ["e7", "e5", "e5"],
                ["g1", "f3", "Nf3"],
                ["b8", "c6", "Nc6"],
                ["f1", "b5", "Bb5"],
                ["a7", "a6", "a6"],
                ["e1", "g1", "O-O"],
            ],
        );
        assert.equal(game!.opening?.eco, "C70");
        assert.deepEqual(game!.end, { state: "resignation", winner: "b" });
    });

    test("read a promotion", ({ assert }) => {
        const game = convert("1. a4 b5 2. axb5 a6 3. bxa6 Bb7 4. axb7 h6 5. bxa8=Q", "1-0");

        assert.containsSubset(game!.moves.at(-1), { from: "b7", to: "a8", promotion: "q" });
    });

    test("find how a game ended", ({ assert }) => {
        assert.deepEqual(convert("1. f3 e5 2. g4 Qh4#", "0-1")!.end, { state: "checkmate", winner: "b" });
        assert.deepEqual(convert("1. e4 e5", "1-0", "Time forfeit")!.end, { state: "timeout", winner: "w" });
        assert.deepEqual(convert("1. e4 e5", "1/2-1/2")!.end, { state: "draw", reason: "agreement" });
        assert.deepEqual(convert("1. e4 e5", "1/2-1/2", "Time forfeit")!.end, { state: "draw", reason: "timeout" });
    });

    test("skip the games that cannot be used", ({ assert }) => {
        assert.isNull(convert("1. e4", "1-0", "Abandoned"));
        assert.isNull(convert("1. e4 e5 2. Ke3", "1-0"));
        assert.isNull(convert("1. f3 e5 2. g4 Qh4# 3. a3", "0-1"));
        assert.isNull(convert("1. e4 e5", "*"));
    });
});
