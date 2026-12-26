import type { SavedGame } from "@primechess/types";
import type { ReceivedClock } from "~/types/ChessGame";

export function useGameReview({ players, state, moveTimes, finalTimes }: SavedGame) {
    const { account } = useAuth();
    const core = useGameCore(state);

    const viewerIndex: number = account.value
        ? players.findIndex(({ username }) => username === account.value?.username)
        : -1;
    const playerIndex: number | undefined = viewerIndex === -1 ? undefined : viewerIndex;

    const clock = computed<ReceivedClock | null>(() => {
        if (!state.timeControl) return null;
        if (finalTimes && core.activeHalfmoveIndex.value === moveTimes.length) {
            return { times: finalTimes, runningIndex: null, receivedAt: 0 };
        }

        const initialTime: number = state.timeControl.initial * 1000;
        const times: number[] = [initialTime, initialTime];

        moveTimes.slice(0, core.activeHalfmoveIndex.value).forEach((time, index) => {
            times[index % 2] = time ?? initialTime;
        });

        return { times, runningIndex: null, receivedAt: 0 };
    });

    core.playerInFrontIndex.value = playerIndex ?? 0;

    return {
        ...core,
        playerIndex,
        clock,
        isReview: true,
        isRated: players.some(({ ratingChange }) => ratingChange !== null),
        playerNames: players.map(({ username }) => username ?? "Guest"),
        playerRatings: players.map(({ rating }) => rating),
        ratingChanges: players.map(({ ratingChange }) => ratingChange),
    };
}
