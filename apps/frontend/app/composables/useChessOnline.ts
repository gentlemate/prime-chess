import type { Move } from "@primechess/chess-lib";
import type { GameSession, Move as PlayedMove, PromotionPiece } from "@primechess/types";
import { ApiService } from "~/services/ApiService";

type SessionEvent = {
    event: "player-joined";
    session: GameSession;
};

type MoveEvent = {
    event: "move";
    session: GameSession;
    move: PlayedMove;
    ply: number;
};

export function useChessOnline(gameId: string) {
    const store = useChessStore();
    const core = useChessCore();

    let unsubscribe: (() => Promise<void>) | null = null;
    const playerIndex = ref<number | undefined>(undefined);
    const session = ref<GameSession | null>(null);

    const isWaiting = computed<boolean>(() => session.value?.hasStarted === false);
    const canMove = computed<boolean>(
        () => core.canMove.value && !isWaiting.value && playerIndex.value === core.activePlayerIndex.value,
    );

    let isLoaded = false;
    let pendingEvents: (SessionEvent | MoveEvent)[] = [];

    onMounted(async () => {
        try {
            unsubscribe = await ApiService.subscribe(gameId, (data: SessionEvent | MoveEvent) => {
                if (!isLoaded) {
                    pendingEvents.push(data);
                    return;
                }
                applyEvent(data);
            });

            await sync();
            core.playerInFrontIndex.value = playerIndex.value ?? 0;
        } catch (error) {
            console.error("Failed to join game.", error);
            navigateTo("/");
        }
    });

    onUnmounted(() => {
        unsubscribe?.();
    });

    async function sync(): Promise<void> {
        isLoaded = false;
        const data = await ApiService.joinGame(gameId);
        playerIndex.value = data.playerIndex;
        core.loadState(data.state);
        applySession(data.session);
        store.storeGame("online", { id: data.gameId, state: data.state });
        isLoaded = true;

        const queued = pendingEvents;
        pendingEvents = [];
        queued.forEach(applyEvent);
    }

    function applySession(data: GameSession): void {
        session.value = data;
    }

    function applyEvent(data: SessionEvent | MoveEvent): void {
        if (data.event !== "move") {
            applySession(data.session);
            return;
        }

        const playedHalfmoves: number = core.algebraicMoves.value.length;

        if (data.ply <= playedHalfmoves) return;

        if (data.ply > playedHalfmoves + 1) {
            sync().catch((error) => console.error("Failed to resync game.", error));
            return;
        }

        const move: Move | null = core.tryMove(data.move.from, data.move.to, data.move.promotion);
        if (move) store.storeMove(move);
        applySession(data.session);
    }

    async function tryMove(from: string, to: string, promotion?: PromotionPiece): Promise<void> {
        try {
            await ApiService.move(gameId, { from, to, promotion });
        } catch (error) {
            console.error("Failed to play move.", error);
        }
    }

    return {
        ...core,
        playerIndex,
        isWaiting,
        canMove,
        tryMove,
    };
}
