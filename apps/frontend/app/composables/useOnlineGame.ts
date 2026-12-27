import type { Move } from "@primechess/chess-lib";
import {
    drawOfferMoveCount,
    openingMoveCount,
    type ChatMessage,
    type GameEvent,
    type GameSession,
    type PlayedMove,
    type PromotionPiece,
} from "@primechess/types";
import { ApiError, ApiService } from "~/services/ApiService";
import { RealtimeService } from "~/services/RealtimeService";
import type { Premove, ReceivedClock, ReceivedCountdown } from "~/types/ChessGame";

export function useOnlineGame(gameId: string) {
    const store = useChessStore();
    const core = useGameCore();
    const { arePremovesEnabled } = useSettings();

    let unsubscribe: (() => void) | null = null;
    const playerIndex = ref<number | undefined>(undefined);
    const session = ref<GameSession | null>(null);
    const clock = ref<ReceivedClock | null>(null);
    const firstMoveCountdown = ref<ReceivedCountdown | null>(null);
    const messages = ref<ChatMessage[]>([]);
    const spectatorCount = ref<number>(0);
    const isMissing = ref<boolean>(false);
    const plannedPremove = ref<Premove | null>(null);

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
    const isPublic = computed<boolean>(() => session.value?.isPublic === true);
    const isPlayer = computed<boolean>(() => playerIndex.value !== undefined);
    const isSpectating = computed<boolean>(() => session.value !== null && !isPlayer.value);
    const canChat = computed<boolean>(() => isPlayer.value && session.value?.hasStarted === true);
    const isWaiting = computed<boolean>(() => session.value?.hasStarted === false);
    const isPlaying = computed<boolean>(
        () => isPlayer.value && session.value?.hasStarted === true && core.status.value.state === "ongoing",
    );
    const isYourTurn = computed<boolean>(() => isPlaying.value && playerIndex.value === core.activePlayerIndex.value);
    const canMove = computed<boolean>(() => core.canMove.value && isYourTurn.value);
    const canPremove = computed<boolean>(
        () => core.canMove.value && isPlaying.value && !isYourTurn.value && arePremovesEnabled(),
    );
    const premove = computed<Premove | null>(() => (canPremove.value ? plannedPremove.value : null));
    const canAbort = computed<boolean>(
        () => isPlayer.value && core.status.value.state === "ongoing" && !hasPlayed(openingMoveCount),
    );
    const canOfferDraw = computed<boolean>(() => isPlaying.value && hasPlayed(drawOfferMoveCount));
    const isDrawOffered = computed<boolean>(
        () => session.value !== null && session.value.drawOfferIndex === playerIndex.value,
    );
    const isDrawReceived = computed<boolean>(
        () => session.value !== null && session.value.drawOfferIndex !== null && !isDrawOffered.value,
    );

    const rematchGameId = computed<string | null>(() => session.value?.rematchGameId ?? null);
    const canRematch = computed<boolean>(
        () =>
            rematchGameId.value !== null ||
            (isPlayer.value && core.status.value.state !== "ongoing" && core.status.value.state !== "aborted"),
    );
    const isRematchOffered = computed<boolean>(
        () => isPlayer.value && session.value?.rematchOfferIndex === playerIndex.value,
    );
    const isRematchReceived = computed<boolean>(
        () => isPlayer.value && session.value?.rematchOfferIndex === 1 - playerIndex.value!,
    );

    let hasLoaded = false;
    let isLoaded = false;
    let isUnmounted = false;
    let pendingEvents: GameEvent[] = [];
    let unconfirmedMove: PlayedMove["move"] | null = null;

    watch([isPlaying, arePremovesEnabled], ([isPlayingNow, areEnabled]) => {
        if (!isPlayingNow || !areEnabled) cancelPremove();
    });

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

    function hasPlayed(moveCount: number): boolean {
        return core.algebraicMoves.value.length >= moveCount;
    }

    function receiveEvent(data: GameEvent): void {
        if (data.event === "message") {
            addMessages([data.message]);
            return;
        }

        if (data.event === "spectators") {
            spectatorCount.value = data.count;
            return;
        }

        if (isLoaded) applyEvent(data);
        else pendingEvents.push(data);
    }

    async function sync(): Promise<void> {
        isLoaded = false;

        try {
            const data = await ApiService.joinGame(gameId);
            const isUpToDate: boolean =
                hasLoaded && !unconfirmedMove && data.state.moves.length === core.algebraicMoves.value.length;

            hasLoaded = true;
            unconfirmedMove = null;
            playerIndex.value = data.playerIndex ?? undefined;
            if (!isUpToDate) core.loadState(data.state);
            applySession(data.session);
            addMessages(data.messages);
            if (isPlayer.value) store.storeGame("online", { id: data.gameId, state: data.state });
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
        playPremove();
    }

    function resync(): void {
        if (document.visibilityState !== "visible" || !isLoaded) return;

        sync().catch(handleSyncError);
    }

    function handleSyncError(error: unknown): void {
        console.error("Failed to resync game.", error);

        if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
            if (isPlayer.value) store.clearGame();
            navigateTo("/");
        }
    }

    function addMessages(received: ChatMessage[]): void {
        const known = new Set<string>(messages.value.map(({ id }) => id));
        messages.value = [...messages.value, ...received.filter(({ id }) => !known.has(id))].sort((a, b) =>
            a.sentAt.localeCompare(b.sentAt),
        );
    }

    function applySession(data: GameSession): void {
        const isRematchStarting: boolean = session.value?.rematchGameId === null && data.rematchGameId !== null;
        session.value = data;
        clock.value = data.clock ? { ...data.clock, receivedAt: Date.now() } : null;
        firstMoveCountdown.value =
            data.firstMoveTime === null ? null : { time: data.firstMoveTime, receivedAt: Date.now() };
        core.outcome.value = data.outcome;
        if (data.outcome && isPlayer.value) store.storeOutcome(data.outcome);
        if (isRematchStarting && isPlayer.value) navigateTo(`/games/${data.rematchGameId}`);
    }

    function applyEvent(data: GameEvent): void {
        if (data.event === "message" || data.event === "spectators") return;

        if (data.event !== "move") {
            applySession(data.session);
            return;
        }

        const playedHalfmoves: number = core.algebraicMoves.value.length;

        if (unconfirmedMove && data.ply === playedHalfmoves) {
            confirmMove(data);
            return;
        }

        if (data.ply <= playedHalfmoves) return;

        if (data.ply > playedHalfmoves + 1) {
            sync().catch(handleSyncError);
            return;
        }

        const move: Move | null = core.tryMove(data.move.from, data.move.to, data.move.promotion);
        if (move && isPlayer.value) store.storeMove(move);
        applySession(data.session);
        playPremove();
    }

    function confirmMove({ move, session }: PlayedMove & { session: GameSession }): void {
        const isSameMove: boolean =
            move.from === unconfirmedMove?.from &&
            move.to === unconfirmedMove.to &&
            move.promotion === unconfirmedMove.promotion;

        if (!isSameMove) {
            sync().catch(handleSyncError);
            return;
        }

        unconfirmedMove = null;
        applySession(session);
    }

    async function playMove(from: string, to: string, promotion?: PromotionPiece): Promise<void> {
        if (!isYourTurn.value) return;

        const playedMove: Move | null = core.tryMove(from, to, promotion);
        if (!playedMove) return;

        const move: PlayedMove["move"] = { from, to, promotion: playedMove.promotion };
        unconfirmedMove = move;
        store.storeMove(playedMove);

        try {
            await ApiService.move(gameId, move);
        } catch (error) {
            console.error("The server refused the move.", error);
            if (isUnmounted) return;
            if (unconfirmedMove === move) undoUnconfirmedMove();
            sync().catch(handleSyncError);
        }
    }

    function undoUnconfirmedMove(): void {
        unconfirmedMove = null;
        cancelPremove();
        if (core.cancelLastMove()) store.game?.state.moves.pop();
    }

    function setPremove(from: string, to: string): void {
        if (canPremove.value) plannedPremove.value = { from, to };
    }

    function cancelPremove(): void {
        plannedPremove.value = null;
    }

    function playPremove(): void {
        if (!plannedPremove.value || !isYourTurn.value) return;

        const { from, to } = plannedPremove.value;
        cancelPremove();
        playMove(from, to);
    }

    async function sendMessage(text: string): Promise<boolean> {
        try {
            addMessages([await ApiService.sendMessage(gameId, text)]);
            return true;
        } catch (error) {
            console.error("Failed to send the message.", error);
            return false;
        }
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
        firstMoveCountdown,
        playerNames,
        playerRatings,
        ratingChanges,
        isRated,
        isPublic,
        isMissing,
        isWaiting,
        isPlaying,
        isSpectating,
        spectatorCount,
        messages,
        canChat,
        sendMessage,
        canRematch,
        rematchGameId,
        isRematchOffered,
        isRematchReceived,
        canAbort,
        canOfferDraw,
        isDrawOffered,
        isDrawReceived,
        canMove,
        canPremove,
        premove,
        setPremove,
        cancelPremove,
        tryMove: playMove,
        abort: () => act(ApiService.abort(gameId)),
        resign: () => act(ApiService.resign(gameId)),
        offerDraw: () => act(ApiService.offerDraw(gameId)),
        declineDraw: () => act(ApiService.declineDraw(gameId)),
        offerRematch: () => act(ApiService.offerRematch(gameId)),
        declineRematch: () => act(ApiService.declineRematch(gameId)),
    };
}
