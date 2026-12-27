import type { EngineLine, EngineResult } from "~/types/Engine";

const maxScore = 1000;

function getScore({ centipawns, mate }: EngineLine): number {
    if (mate !== null) return mate > 0 ? maxScore : -maxScore;

    return Math.max(-maxScore, Math.min(maxScore, centipawns ?? 0));
}

export default function ({ bestMove, lines }: EngineResult, spread?: number): string | null {
    const candidates: EngineLine[] = lines.filter((line) => line.moves.length > 0);
    if (!spread || candidates.length === 0) return bestMove;

    const bestScore: number = Math.max(...candidates.map(getScore));
    const weights: number[] = candidates.map((line) => Math.exp((getScore(line) - bestScore) / spread));
    let threshold: number = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);

    const index: number = weights.findIndex((weight) => (threshold -= weight) <= 0);

    return candidates[Math.max(0, index)]!.moves[0]!;
}
