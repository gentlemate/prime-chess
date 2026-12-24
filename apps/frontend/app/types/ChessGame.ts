import type { UnwrapNestedRefs } from "vue";

type ChessCore = UnwrapNestedRefs<ReturnType<typeof useChessCore>>;

export type ChessGame = Omit<ChessCore, "tryMove" | "cancelLastMove"> & {
    tryMove: (from: string, to: string) => unknown;
};
