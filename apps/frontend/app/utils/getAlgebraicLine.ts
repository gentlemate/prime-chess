import { chess, type Move } from "@primechess/chess-lib";
import type { PromotionPiece } from "@primechess/types";

export default function (fen: string, moves: string[], isFischerRandom: boolean): string[] {
    const game = isFischerRandom ? chess.fischerRandomFromFen(fen) : chess.fromFen(fen);
    const line: string[] = [];

    for (const move of moves) {
        const promotion = move[4] as PromotionPiece | undefined;
        const playedMove: Move | null = game.tryMove(move.slice(0, 2), move.slice(2, 4), promotion);
        if (!playedMove?.algebraic) break;

        line.push(playedMove.algebraic);
    }

    return line;
}
