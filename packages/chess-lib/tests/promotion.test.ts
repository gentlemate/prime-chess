import { describe, it, expect } from "vitest";
import { chess, chessboard } from "../src/index";
import type { PromotionPiece } from "../src/index";

const fen = "3r3k/4P3/8/8/8/8/8/4K3 w - - 0 1";

describe("Promotion", () => {
    it("should promote to a queen by default", () => {
        const game = chess.fromFen(fen);
        expect(game.tryMove("e7", "e8")?.promotion).toBe("q");
        expect(game.toFen().split(" ")[0]).toBe("3rQ2k/8/8/8/8/8/8/4K3");
    });

    it.each([
        ["q", "3rQ2k/8/8/8/8/8/8/4K3", "e8=Q+"],
        ["r", "3rR2k/8/8/8/8/8/8/4K3", "e8=R+"],
        ["b", "3rB2k/8/8/8/8/8/8/4K3", "e8=B"],
        ["n", "3rN2k/8/8/8/8/8/8/4K3", "e8=N"],
    ] as [PromotionPiece, string, string][])("should promote to %s", (promotion, position, algebraic) => {
        const game = chess.fromFen(fen);
        const move = game.tryMove("e7", "e8", promotion);
        expect(move?.algebraic).toBe(algebraic);
        expect(move?.promotion).toBe(promotion);
        expect(game.toFen().split(" ")[0]).toBe(position);
    });

    it("should promote while capturing", () => {
        const game = chess.fromFen(fen);
        expect(game.tryMove("e7", "d8", "n")?.algebraic).toBe("exd8=N");
        expect(game.toFen().split(" ")[0]).toBe("3N3k/8/8/8/8/8/8/4K3");
    });

    it("should refuse an unknown promotion piece", () => {
        const game = chess.fromFen(fen);
        expect(game.tryMove("e7", "e8", "k" as PromotionPiece)).toBeNull();
        expect(game.toFen()).toBe(fen);
    });

    it("should ignore the promotion piece for other moves", () => {
        const game = chess.new();
        const move = game.tryMove("e2", "e4", "n");
        expect(move?.algebraic).toBe("e4");
        expect(move?.promotion).toBeUndefined();
    });

    it("should cancel an underpromotion", () => {
        const game = chess.fromFen(fen);
        game.tryMove("e7", "d8", "n");
        game.cancelLastMove();
        expect(game.toFen()).toBe(fen);
        expect(game.getChessboard().toFen()).toBe(fen.split(" ")[0]);
    });

    it("should carry out and undo an underpromotion on a chessboard", () => {
        const game = chess.fromFen(fen);
        const board = chessboard.fromFen(fen.split(" ")[0]);
        const move = game.tryMove("e7", "d8", "r")!;
        board.carryOutMove(move);
        expect(board.toFen()).toBe("3R3k/8/8/8/8/8/8/4K3");
        board.undoMove(move);
        expect(board.toFen()).toBe(fen.split(" ")[0]);
    });
});

describe("Mating material", () => {
    it.each([
        ["a lone king", "4k3/pppp4/8/8/8/8/8/4K3 w - - 0 1", false],
        ["a single knight", "4k3/pppp4/8/8/8/8/8/4KN2 w - - 0 1", false],
        ["a single bishop", "4k3/pppp4/8/8/8/8/8/4KB2 w - - 0 1", false],
        ["bishops on the same color", "4k3/pppp4/8/8/8/3B4/8/4KB2 w - - 0 1", false],
        ["a pair of bishops", "4k3/pppp4/8/8/8/8/8/2B1KB2 w - - 0 1", true],
        ["a bishop and a knight", "4k3/pppp4/8/8/8/8/8/4KBN1 w - - 0 1", true],
        ["a pawn", "4k3/pppp4/8/8/8/8/4P3/4K3 w - - 0 1", true],
        ["a rook", "4k3/pppp4/8/8/8/8/8/R3K3 w - - 0 1", true],
    ])("should handle %s", (_, position, expected) => {
        expect(chess.fromFen(position).hasMatingMaterial("w")).toBe(expected);
        expect(chess.fromFen(position).hasMatingMaterial("b")).toBe(true);
    });
});
