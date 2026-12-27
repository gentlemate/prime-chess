import { describe, it, expect } from "vitest";
import { chess, type Chess } from "../src/index";

const premoves = (game: Chess, from: string): string[] => Object.keys(game.getPremoves()[from] ?? {}).sort();

describe("Premoves", () => {
    it("should give the premoves of the player who is waiting", () => {
        const game = chess.new();
        expect(premoves(game, "e2")).toEqual([]);
        expect(premoves(game, "e7")).toEqual(["d6", "e5", "e6", "f6"]);

        game.tryMove("e2", "e4");
        expect(premoves(game, "e4")).toEqual(["d5", "e5", "f5"]);
        expect(premoves(game, "e7")).toEqual([]);
    });

    it("should go through pieces and reach the squares of its own pieces", () => {
        const game = chess.new();
        expect(premoves(game, "g8")).toEqual(["e7", "f6", "h6"]);
        expect(premoves(game, "a8")).toEqual(
            ["a1", "a2", "a3", "a4", "a5", "a6", "a7", "b8", "c8", "d8", "e8", "f8", "g8", "h8"].sort(),
        );
        expect(premoves(game, "c8")).toEqual(["a6", "b7", "d7", "e6", "f5", "g4", "h3"]);
    });

    it("should include castling only while the player keeps the right to it", () => {
        const position = "r3k2r/8/8/8/8/8/8/4K3 w";
        const near = ["d7", "d8", "e7", "f7", "f8"];
        expect(premoves(chess.fromFen(`${position} kq - 0 1`), "e8")).toEqual(["a8", "c8", ...near, "g8", "h8"]);
        expect(premoves(chess.fromFen(`${position} k - 0 1`), "e8")).toEqual([...near, "g8", "h8"]);
        expect(premoves(chess.fromFen(`${position} - - 0 1`), "e8")).toEqual(near);
    });

    it("should never give the square of the king itself in fischer random", () => {
        const game = chess.fischerRandomFromFen("5rkr/8/8/8/8/8/8/5RKR w KQkq - 0 1");
        expect(premoves(game, "g8")).toEqual(["c8", "f7", "f8", "g7", "h7", "h8"]);
    });

    it("should let a pawn reach the last rank", () => {
        const game = chess.fromFen("4k3/8/8/8/8/8/p7/4K3 w - - 0 1");
        expect(premoves(game, "a2")).toEqual(["a1", "b1"]);
    });

    it("should not change the game", () => {
        const game = chess.new();
        const fen = game.toFen();
        const legalMoves = game.getLegalMoves();
        game.getPremoves();
        expect(game.toFen()).toBe(fen);
        expect(game.getLegalMoves()).toEqual(legalMoves);
    });

    it("should give nothing once the game is over", () => {
        const game = chess.new();
        for (const [from, to] of [
            ["f2", "f3"],
            ["e7", "e5"],
            ["g2", "g4"],
            ["d8", "h4"],
        ] as const) {
            game.tryMove(from, to);
        }
        expect(game.getStatus().state).toBe("checkmate");
        expect(game.getPremoves()).toEqual({});
    });
});
