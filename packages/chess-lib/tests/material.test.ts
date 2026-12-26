import { describe, it, expect } from "vitest";
import { chess } from "../src/index";
import type { Chess } from "../src/index";

const play = (game: Chess, moves: string[]): void => {
    for (const move of moves) {
        const [from, to] = move.split("-");
        expect(game.tryMove(from, to)).not.toBeNull();
    }
};

const summarize = (game: Chess, halfmoveIndex?: number): Record<string, [string, number]> =>
    Object.fromEntries(
        Object.entries(game.getMaterial(halfmoveIndex)).map(([color, { capturedPieces, advantage }]) => [
            color,
            [capturedPieces.map((piece) => piece.color + piece.name).join(" "), advantage],
        ]),
    );

describe("Material", () => {
    it("should be even at the start", () => {
        expect(summarize(chess.new())).toEqual({ w: ["", 0], b: ["", 0] });
    });

    it("should give the captured pieces to the player who took them", () => {
        const game = chess.new();
        play(game, ["e2-e4", "d7-d5", "e4-d5", "d8-d5", "b1-c3", "a7-a6", "c3-d5"]);
        expect(summarize(game)).toEqual({ w: ["bp bq", 9], b: ["wp", -9] });
    });

    it("should sort the captured pieces from the pawn to the queen", () => {
        const game = chess.fromFen("3qk3/8/2r5/4p3/3N4/8/8/3QK3 w - - 0 1");
        play(game, ["d4-c6", "e8-f7", "c6-e5", "f7-e8", "d1-d8"]);
        expect(summarize(game).w[0]).toBe("bp br bq");
    });

    it("should count an en passant capture", () => {
        const game = chess.new();
        play(game, ["e2-e4", "a7-a6", "e4-e5", "d7-d5", "e5-d6"]);
        expect(summarize(game)).toEqual({ w: ["bp", 1], b: ["", -1] });
    });

    it("should count a promotion without a captured piece", () => {
        const game = chess.fromFen("7k/4P3/8/8/8/8/8/4K3 w - - 0 1");
        expect(summarize(game).w).toEqual(["", 1]);
        game.tryMove("e7", "e8", "q");
        expect(summarize(game)).toEqual({ w: ["", 9], b: ["", -9] });
    });

    it("should count an underpromotion with a captured piece", () => {
        const game = chess.fromFen("3r3k/4P3/8/8/8/8/8/4K3 w - - 0 1");
        expect(summarize(game).w).toEqual(["", -4]);
        game.tryMove("e7", "d8", "n");
        expect(summarize(game)).toEqual({ w: ["br", 3], b: ["", -3] });
    });

    it("should not count castling as a capture", () => {
        const standard = chess.fromFen("4k3/8/8/8/8/8/8/4K2R w K - 0 1");
        play(standard, ["e1-g1"]);
        expect(summarize(standard)).toEqual({ w: ["", 5], b: ["", -5] });

        const fischerRandom = chess.fischerRandomFromFen("1r3kr1/pppppppp/8/8/8/8/PPPPPPPP/1R3KR1 w KQkq - 0 1");
        play(fischerRandom, ["f1-g1"]);
        expect(fischerRandom.getHistory()[1].move?.algebraic).toMatch(/^O-O/);
        expect(summarize(fischerRandom)).toEqual({ w: ["", 0], b: ["", 0] });
    });

    it("should forget a cancelled capture", () => {
        const game = chess.new();
        play(game, ["e2-e4", "d7-d5", "e4-d5"]);
        game.cancelLastMove();
        expect(summarize(game)).toEqual({ w: ["", 0], b: ["", 0] });
    });

    it("should count an earlier position", () => {
        const game = chess.new();
        play(game, ["e2-e4", "d7-d5", "e4-d5", "d8-d5"]);
        expect(summarize(game, 0)).toEqual({ w: ["", 0], b: ["", 0] });
        expect(summarize(game, 3)).toEqual({ w: ["bp", 1], b: ["", -1] });
        expect(summarize(game, 4)).toEqual({ w: ["bp", 0], b: ["wp", 0] });
        expect(summarize(game, 99)).toEqual(summarize(game, 4));
        expect(summarize(game, -1)).toEqual(summarize(game, 0));
    });

    it("should not reorder the history", () => {
        const game = chess.new();
        play(game, ["e2-e4", "d7-d5", "e4-d5", "d8-d5", "b1-c3", "a7-a6", "c3-d5"]);
        const history = game.getHistory();
        game.getMaterial();
        expect(game.getHistory()).toEqual(history);
    });
});
