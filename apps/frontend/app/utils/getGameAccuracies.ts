import type { AnalyzedPosition, GradedMove } from "~/types/GameAnalysis";

function getDeviation(values: number[]): number {
    const mean: number = values.reduce((sum, value) => sum + value, 0) / values.length;

    return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
}

export default function (positions: AnalyzedPosition[], moves: GradedMove[]): number[] {
    const chances: number[] = positions.map(({ whiteChance }) => whiteChance);
    const windowSize: number = Math.max(2, Math.min(8, Math.floor(moves.length / 10)));
    const firstPlayerIndex: number = positions[0]!.fen.split(" ")[1] === "w" ? 0 : 1;

    const weightedMoves = moves.map(({ accuracy }, index) => {
        const windowStart: number = Math.max(0, index + 2 - windowSize);
        const deviation: number = getDeviation(chances.slice(windowStart, windowStart + windowSize));

        return {
            accuracy,
            weight: Math.max(0.5, Math.min(12, deviation)),
            playerIndex: (firstPlayerIndex + index) % 2,
        };
    });

    return [0, 1].map((playerIndex) => {
        const playedMoves = weightedMoves.filter((move) => move.playerIndex === playerIndex);
        if (playedMoves.length === 0) return 100;

        const totalWeight: number = playedMoves.reduce((sum, { weight }) => sum + weight, 0);
        const weightedMean: number =
            playedMoves.reduce((sum, { accuracy, weight }) => sum + accuracy * weight, 0) / totalWeight;
        const harmonicMean: number =
            playedMoves.length / playedMoves.reduce((sum, { accuracy }) => sum + 1 / Math.max(1, accuracy), 0);

        return Math.round((weightedMean + harmonicMean) / 2);
    });
}
