import type { Opening } from "@primechess/chess-lib/openings";
import { ChessVariant } from "@primechess/types";
import type { ChessGame } from "~/types/ChessGame";

type OpeningFinder = typeof import("@primechess/chess-lib/openings").getOpening;

export function useOpening(game: ChessGame) {
    const findOpening = shallowRef<OpeningFinder | null>(null);
    const opening = computed<Opening | null>(() =>
        game.variant === ChessVariant.Standard ? (findOpening.value?.(game.history) ?? null) : null,
    );

    onMounted(async () => {
        try {
            findOpening.value = (await import("@primechess/chess-lib/openings")).getOpening;
        } catch (error) {
            console.error("Failed to load the openings.", error);
        }
    });

    return opening;
}
