import type { Move } from "@primechess/chess-lib";
import type { PromotionPiece } from "@primechess/types";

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

    return {
        ...core,
        tryMove,
        cancelLastMove,
    };
}
