import type { MatchRequest } from "@primechess/types";
import { RealtimeService } from "~/services/RealtimeService";

export function useMatchmaking() {
    const isSearching = ref<boolean>(false);
    const hasSearchError = ref<boolean>(false);

    let searchCount = 0;
    let unsubscribe: (() => void) | null = null;

    async function search(request: MatchRequest): Promise<void> {
        const searchId = ++searchCount;
        isSearching.value = true;
        hasSearchError.value = false;

        try {
            await RealtimeService.openSession();
            if (searchId !== searchCount) return;

            const stopListening = await RealtimeService.search(request, async (gameId) => {
                if (searchId !== searchCount) return;

                stopSearching();
                await navigateTo(`/games/${gameId}`);
            });

            if (searchId === searchCount) unsubscribe = stopListening;
            else stopListening();
        } catch (error) {
            console.error("Failed to search for an opponent.", error);
            if (searchId !== searchCount) return;

            isSearching.value = false;
            hasSearchError.value = true;
        }
    }

    function stopSearching(): void {
        searchCount++;
        isSearching.value = false;
        unsubscribe?.();
        unsubscribe = null;
    }

    onBeforeUnmount(stopSearching);

    return { isSearching, hasSearchError, search, stopSearching };
}
