import type { LiveGame } from "@primechess/types";
import { RealtimeService } from "~/services/RealtimeService";

export type ReceivedLiveGame = LiveGame & { receivedAt: number };

export function useLiveGames() {
    const liveGames = ref<ReceivedLiveGame[]>([]);
    const now = ref<number>(0);

    let isStopped = false;
    let unsubscribe: (() => void) | null = null;
    let interval: ReturnType<typeof setInterval> | undefined;

    function receive(games: LiveGame[]): void {
        now.value = Date.now();
        liveGames.value = games.map((game) => ({ ...game, receivedAt: now.value }));
    }

    onMounted(async () => {
        interval = setInterval(() => {
            now.value = Date.now();
        }, 200);

        try {
            const stopListening = await RealtimeService.watchLiveGames(receive);

            if (isStopped) stopListening();
            else unsubscribe = stopListening;
        } catch (error) {
            console.error("Failed to watch the live games.", error);
        }
    });

    onBeforeUnmount(() => {
        isStopped = true;
        clearInterval(interval);
        unsubscribe?.();
    });

    return { liveGames, now };
}
