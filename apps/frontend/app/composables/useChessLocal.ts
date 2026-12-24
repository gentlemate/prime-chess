import type { Move } from "@primechess/chess-lib";
import type { GameOutcome, PromotionPiece } from "@primechess/types";

export function useChessLocal() {
    const store = useChessStore();
    const core = useChessCore(store.game?.state ?? null);

    onMounted(() => {
        if (core.fen.value) {
            store.storeInitialFen(core.fen.value);
        }
    });

    function tryMove(from: string, to: string, promotion?: PromotionPiece): void {
        const move: Move | null = core.tryMove(from, to, promotion);
        if (move) store.storeMove(move);
    }

    function cancelLastMove(): void {
        if (core.cancelLastMove()) {
            store.game?.state.moves.pop();
        }
    }

    function loseOnTime(playerIndex: number): void {
        const winner = playerIndex === 0 ? "b" : "w";
        const outcome: GameOutcome = core.hasMatingMaterial(winner)
            ? { state: "timeout", winner }
            : { state: "draw", reason: "timeout" };

        core.outcome.value = outcome;
        store.storeOutcome(outcome);
    }

    return {
        ...core,
        loseOnTime,
        tryMove,
        cancelLastMove,
    };
}
