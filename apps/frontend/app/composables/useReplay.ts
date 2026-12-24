import { chess, chessboard, Directions, type HistoryEntry, type Move, type Squares } from "@primechess/chess-lib";

export function useReplay(moves: [from: string, to: string][], startIndex: number = 0, delay: number = 1500) {
    const game = chess.new();
    moves.forEach(([from, to]) => game.tryMove(from, to));

    const history: HistoryEntry[] = game.getHistory();
    const { files, ranks } = game.getChessboard();
    const rows: string[] = [...ranks].reverse();
    const columns: string[] = files;

    const halfmoveIndex = ref<number>(startIndex);
    const squares = computed<Squares>(() =>
        chessboard.fromFen(history[halfmoveIndex.value]?.fen ?? game.toFen()).getSquares(),
    );
    const activeMove = computed<Move | null>(() => history[halfmoveIndex.value]?.move ?? null);
    const checkedSquare = computed<string | null>(() => history[halfmoveIndex.value]?.checkedSquare ?? null);
    const isFinished = computed<boolean>(() => halfmoveIndex.value === history.length - 1);

    let interval: ReturnType<typeof setInterval> | undefined;

    onMounted(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            halfmoveIndex.value = history.length - 1;
            return;
        }

        interval = setInterval(() => {
            halfmoveIndex.value = (halfmoveIndex.value + 1) % history.length;
        }, delay);
    });

    onBeforeUnmount(() => {
        clearInterval(interval);
    });

    return {
        rows,
        columns,
        squares,
        activeMove,
        checkedSquare,
        halfmoveIndex,
        isFinished,
        playerInFrontDirection: Directions.Up,
    };
}
