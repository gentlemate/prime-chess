import { chess, type HistoryEntry } from "@primechess/chess-lib";
import type { AnalyzedPosition, GradedMove, MoveQuality } from "~/types/GameAnalysis";

const inaccuracyLoss = 5;
const mistakeLoss = 10;
const blunderLoss = 15;
const greatMoveGap = 10;
const sacrificedPoints = 2;
const winningChance = 97;

const isWhiteToMove = ({ fen }: AnalyzedPosition): boolean => fen.split(" ")[1] === "w";

function getMoveAccuracy(loss: number): number {
    if (loss <= 0) return 100;

    return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669 + 1));
}

function getAdvantage(fen: string, moves: string[], color: "w" | "b", isFischerRandom: boolean): number {
    const game = isFischerRandom ? chess.fischerRandomFromFen(fen) : chess.fromFen(fen);
    moves.forEach((move) => game.tryMove(move.slice(0, 2), move.slice(2, 4)));

    return game.getMaterial()[color]?.advantage ?? 0;
}

function isSacrifice(
    before: AnalyzedPosition,
    after: AnalyzedPosition,
    toSquare: string,
    isFischerRandom: boolean,
): boolean {
    const replies: string[] = after.lines[0]?.moves ?? [];
    if (replies[0]?.slice(2, 4) !== toSquare) return false;

    const color: "w" | "b" = isWhiteToMove(before) ? "w" : "b";
    const initialAdvantage: number = getAdvantage(before.fen, [], color, isFischerRandom);
    const finalAdvantage: number = getAdvantage(after.fen, replies.slice(0, 2), color, isFischerRandom);

    return initialAdvantage - finalAdvantage >= sacrificedPoints;
}

export default function (
    positions: AnalyzedPosition[],
    history: HistoryEntry[],
    isFischerRandom: boolean,
): GradedMove[] {
    return positions.slice(1).map((after, index) => {
        const before: AnalyzedPosition = positions[index]!;
        const move = history[index + 1]!.move!;
        const previousMove = history[index]!.move;
        const getChance = (whiteChance: number): number => (isWhiteToMove(before) ? whiteChance : 100 - whiteChance);

        const isBest: boolean = getUciMove(move, isFischerRandom) === before.lines[0]?.moves[0];
        const loss: number = isBest ? 0 : getChance(before.whiteChance) - getChance(after.whiteChance);
        const secondChance: number | null = before.lines[1] ? getChance(before.lines[1].whiteChance) : null;
        const isRecapture: boolean = !!previousMove?.capturedPiece && previousMove.toSquare === move.toSquare;

        let quality: MoveQuality = isBest ? "best" : "good";

        if (loss >= blunderLoss) quality = "blunder";
        else if (loss >= mistakeLoss) quality = "mistake";
        else if (loss >= inaccuracyLoss) quality = "inaccuracy";
        else if (isBest && secondChance !== null && !isRecapture) {
            const isWinningAnyway: boolean = secondChance >= winningChance;

            if (
                !isWinningAnyway &&
                getChance(after.whiteChance) >= 50 &&
                isSacrifice(before, after, move.toSquare, isFischerRandom)
            ) {
                quality = "brilliant";
            } else if (getChance(before.whiteChance) - secondChance >= greatMoveGap) {
                quality = "great";
            }
        }

        return { quality, accuracy: getMoveAccuracy(loss) };
    });
}
