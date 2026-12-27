import { Fen } from "../fen/Fen";
import type { HistoryEntry } from "../types/HistoryEntry";
import type { Opening } from "./Opening";
import openings from "./openings.json";

export type { Opening } from "./Opening";

const openingsByPosition: Map<string, string> = new Map(Object.entries(openings));

const getPosition = (fen: string): string => fen.split(" ").slice(0, 3).join(" ");

export function getOpening(history: Pick<HistoryEntry, "fen">[]): Opening | null {
    if (!history[0] || getPosition(history[0].fen) !== getPosition(Fen.InitialFenString)) return null;

    for (let index = history.length - 1; index > 0; index--) {
        const opening: string | undefined = openingsByPosition.get(getPosition(history[index].fen));
        if (opening) return { eco: opening.slice(0, 3), name: opening.slice(4) };
    }

    return null;
}
