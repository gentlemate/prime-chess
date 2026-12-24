import type { ChessVariant } from "@primechess/types";
import { ApiService } from "~/services/ApiService";

export function useCreateGame() {
    const store = useChessStore();
    const isLoading = ref<boolean>(false);
    const hasError = ref<boolean>(false);

    async function createLocalGame(variant: ChessVariant): Promise<void> {
        store.storeGame("local", { variant });
        await navigateTo("/local");
    }

    async function createOnlineGame(variant: ChessVariant): Promise<void> {
        isLoading.value = true;
        hasError.value = false;

        try {
            const data = await ApiService.createGame(variant);
            store.storeGame("online", { id: data.gameId, state: data.state });
            await navigateTo(`/online/${data.gameId}`);
        } catch (error) {
            hasError.value = true;
            console.error("Failed to create game.", error);
        } finally {
            isLoading.value = false;
        }
    }

    return {
        isLoading,
        hasError,
        createLocalGame,
        createOnlineGame,
    };
}
