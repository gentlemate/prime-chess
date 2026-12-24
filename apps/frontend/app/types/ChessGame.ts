import type { PromotionPiece } from "@primechess/types";
import type { UnwrapNestedRefs } from "vue";

type ChessCore = UnwrapNestedRefs<ReturnType<typeof useChessCore>>;

export type ChessGame = Omit<ChessCore, "tryMove" | "cancelLastMove"> & {
    tryMove: (from: string, to: string, promotion?: PromotionPiece) => unknown;
    isWaiting?: boolean;
};
