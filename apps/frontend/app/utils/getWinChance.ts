import type { EngineScore } from "~/types/Engine";

const maxCentipawns = 1000;

export default function ({ centipawns, mate }: EngineScore): number {
    const score: number = mate !== null ? (mate > 0 ? maxCentipawns : -maxCentipawns) : (centipawns ?? 0);
    const limitedScore: number = Math.max(-maxCentipawns, Math.min(maxCentipawns, score));

    return 100 / (1 + Math.exp(-0.00368208 * limitedScore));
}
