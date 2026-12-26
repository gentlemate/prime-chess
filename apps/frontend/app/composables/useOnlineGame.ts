import type { Move } from "@primechess/chess-lib";
import type { GameEvent, GameSession, PromotionPiece } from "@primechess/types";
import { ApiError, ApiService } from "~/services/ApiService";
import { RealtimeService } from "~/services/RealtimeService";
import type { ReceivedClock } from "~/types/ChessGame";

export function useOnlineGame(gameId: string) {
    const store = useChessStore();
    const core = useGameCore();

    let unsubscribe: (() => void) | null = null;
    const playerIndex = ref<number | undefined>(undefined);
    const session = ref<GameSession | null>(null);
    const clock = ref<ReceivedClock | null>(null);
    const isMissing = ref<boolean>(false);

    const playerNames = computed<(string | null)[]>(
        () => session.value?.players.map((player) => player && (player.username ?? "Guest")) ?? [],
    );
    const playerRatings = computed<(number | null)[]>(
        () => session.value?.players.map((player) => player?.rating ?? null) ?? [],
    );
    const ratingChanges = computed<(number | null)[]>(
        () => session.value?.players.map((player) => player?.ratingChange ?? null) ?? [],
    );
    const isRated = computed<boolean>(() => session.value?.isRated === true);
    const isWaiting = computed<boolean>(() => session.value?.hasStarted === false);
    const isPlaying = computed<boolean>(
        () => session.value?.hasStarted === true && core.status.value.state === "ongoing",
    );
    const canMove = computed<boolean>(
        () => core.canMove.value && isPlaying.value && playerIndex.value === core.activePlayerIndex.value,
    );
    const isDrawOffered = computed<boolean>(
        () => session.value !== null && session.value.drawOfferIndex === playerIndex.value,
    );
    const isDrawReceived = computed<boolean>(
        () => session.value !== null && session.value.drawOfferIndex !== null && !isDrawOffered.value,
    );

    let isLoaded = false;
    let isUnmounted = false;
    let pendingEvents: GameEvent[] = [];

    onMounted(async () => {
        try {
            await RealtimeService.openSession();
            await ApiService.joinGame(gameId);
            unsubscribe = await RealtimeService.subscribe(gameId, receiveEvent, resync);

            if (isUnmounted) {
                unsubscribe();
                return;
            }

            await sync();
            core.playerInFrontIndex.value = playerIndex.value ?? 0;
            document.addEventListener("visibilitychange", resync);
        } catch (error) {
            if (error instanceof ApiError && error.status === 404) {
                isMissing.value = true;
                return;
            }

            console.error("Failed to join game.", error);
            if (!isUnmounted) navigateTo("/");
        }
    });

    onUnmounted(() => {
        isUnmounted = true;
        document.removeEventListener("visibilitychange", resync);
        unsubscribe?.();
    });

    function receiveEvent(data: GameEvent): void {
        if (isLoaded) applyEvent(data);
        else pendingEvents.push(data);
    }

    async function sync(): Promise<void> {
        isLoaded = false;

        try {
            const data = await ApiService.joinGame(gameId);
            const isUpToDate: boolean =
                playerIndex.value !== undefined && data.state.moves.length === core.algebraicMoves.value.length;

            playerIndex.value = data.playerIndex;
            if (!isUpToDate) core.loadState(data.state);
            applySession(data.session);
            store.storeGame("online", { id: data.gameId, state: data.state });
        } finally {
            isLoaded = true;
        }

        const queued = pendingEvents;
        pendingEvents = [];
        if (queued.some((data) => data.event !== "move")) {
            await sync();
            return;
        }
        queued.forEach(applyEvent);
    }

    function resync(): void {
        if (document.visibilityState !== "visible" || !isLoaded) return;

        sync().catch(handleSyncError);
    }

    function handleSyncError(error: unknown): void {
        console.error("Failed to resync game.", error);

        if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
            store.clearGame();
            navigateTo("/");
        }
    }

    function applySession(data: GameSession): void {
        session.value = data;
        clock.value = data.clock ? { ...data.clock, receivedAt: Date.now() } : null;
        core.outcome.value = data.outcome;
        if (data.outcome) store.storeOutcome(data.outcome);
    }

    function applyEvent(data: GameEvent): void {
        if (data.event !== "move") {
            applySession(data.session);
            return;
        }

        const playedHalfmoves: number = core.algebraicMoves.value.length;

        if (data.ply <= playedHalfmoves) return;

        if (data.ply > playedHalfmoves + 1) {
            sync().catch(handleSyncError);
            return;
        }

        const move: Move | null = core.tryMove(data.move.from, data.move.to, data.move.promotion);
        if (move) store.storeMove(move);
        applySession(data.session);
    }

    async function act(action: Promise<void>): Promise<void> {
        try {
            await action;
        } catch (error) {
            console.error("The server refused the action.", error);
        }
    }

    return {
        ...core,
        playerIndex,
        clock,
        playerNames,
        playerRatings,
        ratingChanges,
        isRated,
        isMissing,
        isWaiting,
        isPlaying,
        isDrawOffered,
        isDrawReceived,
        canMove,
        tryMove: (from: string, to: string, promotion?: PromotionPiece) =>
            act(ApiService.move(gameId, { from, to, promotion })),
        resign: () => act(ApiService.resign(gameId)),
        offerDraw: () => act(ApiService.offerDraw(gameId)),
        declineDraw: () => act(ApiService.declineDraw(gameId)),
    };
}
