import { describe, it, expect } from "vitest";
import { chess } from "../src/index";
import type { Chess } from "../src/index";
import { getOpening } from "../src/openings";
import openings from "../src/openings/openings.json";

const play = (moves: string, game: Chess = chess.new()): Chess => {
    for (const move of moves.split(" ")) {
        const [from, to] = move.split("-");
        expect(game.tryMove(from, to)).not.toBeNull();
    }

    return game;
};

const najdorf = "e2-e4 c7-c5 g1-f3 d7-d6 d2-d4 c5-d4 f3-d4 g8-f6 b1-c3 a7-a6";

describe("Openings", () => {
    it.each([
        ["e2-e4", "B00", "King's Pawn Game"],
        ["e2-e4 e7-e5 g1-f3 d7-d6", "C41", "Philidor Defense"],
        ["e2-e4 e7-e5 g1-f3 b8-c6 f1-b5", "C60", "Ruy Lopez"],
        [najdorf, "B90", "Sicilian Defense: Najdorf Variation"],
    ])("should find the opening after %s", (moves, eco, name) => {
        expect(getOpening(play(moves).getHistory())).toEqual({ eco, name });
    });

    it("should find an opening reached by another order of moves", () => {
        const direct = play("d2-d4 d7-d5 c2-c4 e7-e6");
        const transposed = play("c2-c4 e7-e6 d2-d4 d7-d5");

        expect(getOpening(direct.getHistory())).toEqual({ eco: "D30", name: "Queen's Gambit Declined" });
        expect(getOpening(transposed.getHistory())).toEqual(getOpening(direct.getHistory()));
    });

    it("should keep the last known opening when the game goes on", () => {
        const game = play(`${najdorf} h2-h4 h7-h5 a1-b1 a8-a7`);

        expect(getOpening(game.getHistory())?.name).toBe("Sicilian Defense: Najdorf Variation");
    });

    it("should follow the canceled moves", () => {
        const game = play("e2-e4 e7-e5 g1-f3 d7-d6");
        game.cancelLastMove();

        expect(getOpening(game.getHistory())?.name).toBe("King's Knight Opening");
    });

    it("should not find an opening before the first move", () => {
        expect(getOpening(chess.new().getHistory())).toBeNull();
        expect(getOpening([])).toBeNull();
    });

    it("should not find an opening from another starting position", () => {
        const fischerRandom = play("e2-e4", chess.fischerRandomById(0));
        const custom = play("e2-e4", chess.fromFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBN1 w Qkq - 0 1"));

        expect(getOpening(fischerRandom.getHistory())).toBeNull();
        expect(getOpening(custom.getHistory())).toBeNull();
    });

    it("should only hold valid openings", () => {
        const names = Object.values(openings);

        expect(names.length).toBeGreaterThan(3800);
        expect(names.filter((name) => !/^[A-E]\d\d \S.*\S$/.test(name))).toEqual([]);
    });
});
