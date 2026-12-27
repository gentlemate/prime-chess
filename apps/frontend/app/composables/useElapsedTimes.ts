import type { ChessGame } from "~/types/ChessGame";

interface ElapsedTimes {
    gameId: string | null;
    times: number[];
    runningIndex: number | null;
    startedAt: number;
}

export function useElapsedTimes(game: ChessGame) {
    const store = useChessStore();
    const state = useState<ElapsedTimes>("elapsed-times", () => ({
        gameId: null,
        times: [0, 0],
        runningIndex: null,
        startedAt: 0,
    }));
    const now = ref<number>(0);
    let interval: ReturnType<typeof setInterval> | undefined;

    const elapsedTimes = computed<number[]>(() =>
        state.value.times.map((time, index) =>
            index === state.value.runningIndex ? time + Math.max(0, now.value - state.value.startedAt) : time,
        ),
    );

    function update(gameId: string | null, runningIndex: number | null): void {
        now.value = Date.now();

        if (state.value.gameId !== gameId) {
            state.value = { gameId, times: [0, 0], runningIndex, startedAt: now.value };
            return;
        }

        if (state.value.runningIndex === runningIndex) return;

        state.value = { gameId, times: elapsedTimes.value, runningIndex, startedAt: now.value };
    }

    function pause(): void {
        update(store.game?.id ?? null, null);
    }

    onMounted(() => {
        if (game.isReview) return;

        watch(
            () => ({
                gameId: store.game?.id ?? null,
                runningIndex:
                    game.algebraicMoves.length > 0 && game.status.state === "ongoing" ? game.activePlayerIndex : null,
            }),
            ({ gameId, runningIndex }) => {
                if (!game.isSpectating) update(gameId, runningIndex);
            },
            { immediate: true },
        );

        interval = setInterval(() => {
            now.value = Date.now();
        }, 200);
    });

    onBeforeUnmount(() => {
        clearInterval(interval);
    });

    return { elapsedTimes, now, pause };
}
