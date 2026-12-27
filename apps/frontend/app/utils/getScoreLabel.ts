import type { Evaluation } from "~/types/GameAnalysis";

export default function ({ centipawns, mate, whiteChance }: Evaluation): string {
    if (mate === 0) return whiteChance > 50 ? "1-0" : "0-1";
    if (mate !== null) return `${mate < 0 ? "-" : ""}M${Math.abs(mate)}`;

    const pawns: number = (centipawns ?? 0) / 100;
    const text: string = Math.abs(pawns) >= 10 ? String(Math.round(Math.abs(pawns))) : Math.abs(pawns).toFixed(1);

    return Number(text) === 0 ? "0.0" : `${pawns > 0 ? "+" : "-"}${text}`;
}
