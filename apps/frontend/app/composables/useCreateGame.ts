import type { ChessVariant, SideChoice, TimeControl } from "@primechess/types";
import { ApiService } from "~/services/ApiService";
import { RealtimeService } from "~/services/RealtimeService";

export function useCreateGame() {
    const store = useChessStore();
    const isLoading = ref<boolean>(false);
    const hasError = ref<boolean>(false);
    const invitedGameId = ref<string | null>(null);

    let unsubscribe: (() => void) | null = null;
    let isUnmounted = false;

    async function createLocalGame(variant: ChessVariant, timeControl: TimeControl | null = null): Promise<void> {
        store.storeGame("local", { variant, timeControl });
        await navigateTo("/games/local");
    }

    async function createComputerGame(
        variant: ChessVariant,
        timeControl: TimeControl | null,
        side: SideChoice,
        level: number,
    ): Promise<void> {
        const sideIndexes: Record<SideChoice, number> = { white: 0, black: 1, random: Math.floor(Math.random() * 2) };
        const playerIndex: number = sideIndexes[side];

        store.storeGame("computer", { variant, timeControl, computer: { level, playerIndex } });
        await navigateTo("/games/computer");
    }

    async function createOnlineGame(
        variant: ChessVariant,
        timeControl: TimeControl | null,
        side: SideChoice,
    ): Promise<void> {
        isLoading.value = true;
        hasError.value = false;

        try {
            await RealtimeService.openSession();
            const { gameId } = await ApiService.createGame(variant, timeControl, side);
            const stopListening = await RealtimeService.subscribe(
                gameId,
                (data) => {
                    if (data.event === "player-joined") openInvitedGame(gameId);
                },
                checkInvitedGame,
            );

            if (isUnmounted) {
                stopListening();
                return;
            }

            unsubscribe = stopListening;
            invitedGameId.value = gameId;
        } catch (error) {
            hasError.value = true;
            console.error("Failed to create game.", error);
        } finally {
            isLoading.value = false;
        }
    }

    function stopWaiting(): void {
        unsubscribe?.();
        unsubscribe = null;
        invitedGameId.value = null;
    }

    async function openInvitedGame(gameId: string): Promise<void> {
        if (invitedGameId.value !== gameId) return;

        stopWaiting();
        if (!isUnmounted) await navigateTo(`/games/${gameId}`);
    }

    async function checkInvitedGame(): Promise<void> {
        const gameId: string | null = invitedGameId.value;
        if (!gameId || document.visibilityState !== "visible") return;

        try {
            const { session } = await ApiService.joinGame(gameId);
            if (session.hasStarted) await openInvitedGame(gameId);
        } catch (error) {
            console.error("Failed to check the invited game.", error);
        }
    }

    onMounted(() => {
        document.addEventListener("visibilitychange", checkInvitedGame);
    });

    onBeforeUnmount(() => {
        isUnmounted = true;
        document.removeEventListener("visibilitychange", checkInvitedGame);
        stopWaiting();
    });

    return {
        isLoading,
        hasError,
        invitedGameId,
        createLocalGame,
        createComputerGame,
        createOnlineGame,
        stopWaiting,
    };
}
