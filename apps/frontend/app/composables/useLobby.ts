import type { OpenGame } from "@primechess/types";
import { RealtimeService } from "~/services/RealtimeService";

export function useLobby() {
    const openGames = ref<OpenGame[]>([]);
    const joiningId = ref<string | null>(null);
    const hasJoinError = ref<boolean>(false);

    let isStopped = false;
    let unsubscribe: (() => void) | null = null;

    async function join(openGameId: string): Promise<void> {
        if (joiningId.value) return;

        joiningId.value = openGameId;
        hasJoinError.value = false;

        try {
            const gameId = await RealtimeService.joinOpenGame(openGameId);

            if (gameId) await navigateTo(`/games/${gameId}`);
            else hasJoinError.value = true;
        } catch (error) {
            console.error("Failed to join the game.", error);
            hasJoinError.value = true;
        } finally {
            joiningId.value = null;
        }
    }

    onMounted(async () => {
        try {
            const stopListening = await RealtimeService.watchOpenGames((games) => {
                openGames.value = games;
            });

            if (isStopped) stopListening();
            else unsubscribe = stopListening;
        } catch (error) {
            console.error("Failed to watch the open games.", error);
        }
    });

    onBeforeUnmount(() => {
        isStopped = true;
        unsubscribe?.();
    });

    return { openGames, joiningId, hasJoinError, join };
}
