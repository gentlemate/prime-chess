import { ApiError, ApiService } from "~/services/ApiService";

export function useLeaveGame() {
    const store = useChessStore();
    const confirm = useConfirm();

    function confirmDiscard(onDiscard?: () => void): void {
        confirm.require({
            header: "Discard the game?",
            message: "This local game will be lost.",
            acceptProps: { label: "Discard", severity: "danger" },
            rejectProps: { label: "Keep playing", severity: "secondary", variant: "outlined" },
            accept: () => {
                store.clearGame();
                onDiscard?.();
            },
        });
    }

    function confirmAbort(abort: () => unknown): void {
        confirm.require({
            header: "Abort the game?",
            message: "Nobody wins, and the game does not count.",
            acceptProps: { label: "Abort", severity: "danger" },
            rejectProps: { label: "Keep playing", severity: "secondary", variant: "outlined" },
            accept: abort,
        });
    }

    function confirmResign(resign: () => Promise<void>): void {
        confirm.require({
            header: "Resign the game?",
            message: "Your opponent will win.",
            acceptProps: { label: "Resign", severity: "danger" },
            rejectProps: { label: "Keep playing", severity: "secondary", variant: "outlined" },
            accept: resign,
        });
    }

    async function abortGame(gameId: string): Promise<void> {
        try {
            await ApiService.abort(gameId);
        } catch (error) {
            console.error("Failed to abort the game.", error);
            if (!(error instanceof ApiError) || ![403, 404].includes(error.status)) return;
        }

        store.clearGame();
    }

    async function resignGame(gameId: string): Promise<void> {
        try {
            await ApiService.resign(gameId);
        } catch (error) {
            console.error("Failed to resign the game.", error);
            if (!(error instanceof ApiError) || ![403, 404, 409].includes(error.status)) return;
        }

        store.clearGame();
    }

    return {
        confirmDiscard,
        confirmAbort,
        confirmResign,
        abortGame,
        resignGame,
    };
}
