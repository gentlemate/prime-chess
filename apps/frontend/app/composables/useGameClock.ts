import type { ChessGame } from "~/types/ChessGame";

export function useGameClock(game: ChessGame) {
    const { elapsedTimes, now, pause: pauseClock } = useElapsedTimes(game);

    const remainingTimes = computed<number[] | null>(() => {
        const { clock, timeControl } = game;

        if (clock) {
            return clock.times.map((time, index) =>
                index === clock.runningIndex ? Math.max(0, time - Math.max(0, now.value - clock.receivedAt)) : time,
            );
        }

        if (!timeControl) return null;
        if (!game.loseOnTime) return [timeControl.initial * 1000, timeControl.initial * 1000];

        const moveCount: number = game.algebraicMoves.length;
        const incrementCounts: number[] = [Math.max(0, Math.ceil(moveCount / 2) - 1), Math.floor(moveCount / 2)];

        return incrementCounts.map((count, index) =>
            Math.max(0, (timeControl.initial + count * timeControl.increment) * 1000 - elapsedTimes.value[index]!),
        );
    });

    const clocks = computed(() =>
        elapsedTimes.value.map((elapsedTime, index) => {
            const remainingTime: number | undefined = remainingTimes.value?.[index];

            if (remainingTime === undefined) return { time: elapsedTime, severity: "success" };

            return {
                time: Math.ceil(remainingTime / 1000) * 1000,
                severity: remainingTime <= 10000 ? "danger" : remainingTime <= 30000 ? "warn" : "success",
            };
        }),
    );

    watch(remainingTimes, (times) => {
        if (!times || !game.loseOnTime || game.status.state !== "ongoing") return;

        const flaggedIndex: number = times.indexOf(0);
        if (flaggedIndex !== -1) game.loseOnTime(flaggedIndex);
    });

    const firstMoveTime = computed<number | null>(() => {
        const { firstMoveCountdown } = game;
        if (!firstMoveCountdown) return null;

        const elapsedTime: number = Math.max(0, now.value - firstMoveCountdown.receivedAt);

        return Math.ceil(Math.max(0, firstMoveCountdown.time - elapsedTime) / 1000) * 1000;
    });

    return { clocks, firstMoveTime, remainingTimes, pauseClock };
}
