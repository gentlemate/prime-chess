import { describe, it, expect } from "vitest";
import { chess, IChess } from "../src/api/chess";

const play = (game: IChess, moves: string[]): void => {
    for (const move of moves) {
        const from: string = move.slice(0, 2);
        const to: string = move.slice(2, 4);
        expect(game.tryMove(from, to), `${move} should be legal`).not.toBeNull();
    }
};

const knightShuffle: string[] = ["g1f3", "g8f6", "f3g1", "f6g8"];

describe("Game status", () => {
    it("should be ongoing at the start of a game", () => {
        expect(chess.new().getStatus()).toEqual({ state: "ongoing" });
    });

    it("should be ongoing at the start of a Fischer random game", () => {
        expect(chess.fischerRandomById(0).getStatus()).toEqual({ state: "ongoing" });
    });

    describe("checkmate", () => {
        it("should detect the fool's mate", () => {
            const game: IChess = chess.new();
            play(game, ["f2f3", "e7e5", "g2g4", "d8h4"]);
            expect(game.getStatus()).toEqual({ state: "checkmate", winner: "b" });
        });

        it("should detect a back rank mate", () => {
            const game: IChess = chess.fromFen("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1");
            play(game, ["a1a8"]);
            expect(game.getStatus()).toEqual({ state: "checkmate", winner: "w" });
        });

        it("should detect a checkmate loaded from FEN", () => {
            const game: IChess = chess.fromFen("R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1");
            expect(game.getStatus()).toEqual({ state: "checkmate", winner: "w" });
        });

        it("should take precedence over the fifty-move rule", () => {
            const game: IChess = chess.fromFen("6k1/5ppp/8/8/8/8/8/R5K1 w - - 99 80");
            play(game, ["a1a8"]);
            expect(game.getStatus()).toEqual({ state: "checkmate", winner: "w" });
        });
    });

    describe("stalemate", () => {
        it("should detect a stalemate after a move", () => {
            const game: IChess = chess.fromFen("7k/8/6K1/8/8/8/8/5Q2 w - - 0 1");
            play(game, ["f1f7"]);
            expect(game.getStatus()).toEqual({ state: "draw", reason: "stalemate" });
        });

        it("should detect a stalemate loaded from FEN", () => {
            const game: IChess = chess.fromFen("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
            expect(game.getStatus()).toEqual({ state: "draw", reason: "stalemate" });
        });
    });

    describe("fifty-move rule", () => {
        it("should draw when the halfmove clock reaches 100", () => {
            const game: IChess = chess.fromFen("4k3/8/8/8/8/8/8/R3K3 w - - 99 80");
            play(game, ["a1a2"]);
            expect(game.getStatus()).toEqual({ state: "draw", reason: "fifty-move-rule" });
        });

        it("should draw when loaded with a halfmove clock of 100", () => {
            const game: IChess = chess.fromFen("4k3/8/8/8/8/8/8/R3K3 w - - 100 80");
            expect(game.getStatus()).toEqual({ state: "draw", reason: "fifty-move-rule" });
        });

        it("should not draw when the 100th halfmove is a capture", () => {
            const game: IChess = chess.fromFen("4k3/8/8/8/8/8/p7/R3K3 w - - 99 80");
            play(game, ["a1a2"]);
            expect(game.getStatus()).toEqual({ state: "ongoing" });
        });
    });

    describe("threefold repetition", () => {
        it("should draw when the same position occurs three times", () => {
            const game: IChess = chess.new();
            play(game, knightShuffle);
            expect(game.getStatus()).toEqual({ state: "ongoing" });
            play(game, knightShuffle.slice(0, 3));
            expect(game.getStatus()).toEqual({ state: "ongoing" });
            play(game, knightShuffle.slice(3));
            expect(game.getStatus()).toEqual({ state: "draw", reason: "threefold-repetition" });
        });

        it("should ignore an en passant target when no en passant capture is possible", () => {
            const game: IChess = chess.new();
            play(game, ["e2e4", "g8f6", "g1f3", "f6g8", "f3g1", "g8f6", "g1f3", "f6g8", "f3g1"]);
            expect(game.getStatus()).toEqual({ state: "draw", reason: "threefold-repetition" });
        });

        it("should distinguish a position where an en passant capture is possible", () => {
            const kingShuffle: string[] = ["e1e2", "e8e7", "e2e1", "e7e8"];
            const game: IChess = chess.fromFen("4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1");
            play(game, ["d7d5", ...kingShuffle, ...kingShuffle]);
            expect(game.getStatus()).toEqual({ state: "ongoing" });
        });
    });

    describe("insufficient material", () => {
        it.each([
            ["king against king", "4k3/8/8/8/8/8/8/4K3 w - - 0 1"],
            ["king and bishop against king", "4k3/8/8/8/8/8/8/2B1K3 w - - 0 1"],
            ["king and knight against king", "4k3/8/8/8/8/8/8/1N2K3 w - - 0 1"],
            ["bishops on squares of the same color", "4kb2/8/8/8/8/8/8/2B1K3 w - - 0 1"],
        ])("should draw with %s", (_, fen) => {
            expect(chess.fromFen(fen).getStatus()).toEqual({ state: "draw", reason: "insufficient-material" });
        });

        it.each([
            ["bishops on squares of opposite colors", "2b1k3/8/8/8/8/8/8/2B1K3 w - - 0 1"],
            ["king and two knights against king", "4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1"],
            ["a pawn on the board", "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"],
        ])("should not draw with %s", (_, fen) => {
            expect(chess.fromFen(fen).getStatus()).toEqual({ state: "ongoing" });
        });

        it("should draw after the capture that leaves insufficient material", () => {
            const game: IChess = chess.fromFen("4k3/8/8/8/8/8/3n4/2B1K3 w - - 0 1");
            expect(game.getStatus()).toEqual({ state: "ongoing" });
            play(game, ["e1d2"]);
            expect(game.getStatus()).toEqual({ state: "draw", reason: "insufficient-material" });
        });
    });

    describe("game over", () => {
        it("should not allow any move once the game is over", () => {
            const game: IChess = chess.fromFen("4k3/8/8/8/8/8/8/R3K3 w - - 99 80");
            play(game, ["a1a2"]);
            expect(game.getLegalMoves()).toEqual({});
            expect(game.isLegalMove("e8", "d8")).toBe(false);
            expect(game.tryMove("e8", "d8")).toBeNull();
        });

        it("should resume the game when the last move is cancelled after a checkmate", () => {
            const game: IChess = chess.new();
            play(game, ["f2f3", "e7e5", "g2g4", "d8h4"]);
            game.cancelLastMove();
            expect(game.getStatus()).toEqual({ state: "ongoing" });
            expect(game.isLegalMove("d8", "h4")).toBe(true);
        });

        it("should resume the game when the last move is cancelled after a repetition", () => {
            const game: IChess = chess.new();
            play(game, [...knightShuffle, ...knightShuffle]);
            game.cancelLastMove();
            expect(game.getStatus()).toEqual({ state: "ongoing" });
            play(game, ["f6g8"]);
            expect(game.getStatus()).toEqual({ state: "draw", reason: "threefold-repetition" });
        });
    });
});
