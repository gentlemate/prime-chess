import type { Move } from "@primechess/chess-lib";
import { ChessVariant, type GameOutcome, type PromotionPiece } from "@primechess/types";
import { StockfishService } from "~/services/StockfishService";
import type { EngineRequest } from "~/types/Engine";

const minimumDelay = 700;
const candidateCount = 20;

export function useComputerGame(level: number, playerIndex: number) {
    const store = useChessStore();
    const { account } = useAuth();
    const core = useLocalGame();
    const { remainingTimes, pauseClock } = useGameClock(reactive(core));
    const hasEngineError = ref<boolean>(false);

    const { depth, time, spread, elo } = computerLevels[level - 1]!;
    const computerIndex: number = 1 - playerIndex;
    const isFischerRandom: boolean = core.variant.value === ChessVariant.FischerRandom;
    const playerNames: string[] = [account.value?.username ?? "Guest", `Stockfish, level ${level}`];
    if (playerIndex === 1) playerNames.reverse();

    const isComputerTurn = computed<boolean>(
        () => core.status.value.state === "ongoing" && core.activePlayerIndex.value === computerIndex,
    );
    const canMove = computed<boolean>(() => core.canMove.value && !isComputerTurn.value);
    const { canPremove, premove, setPremove, cancelPremove, playPremove } = usePremove({
        isPlaying: computed<boolean>(() => core.status.value.state === "ongoing"),
        isYourTurn: computed<boolean>(() => !isComputerTurn.value),
        isLastMoveShown: core.canMove,
        playMove,
    });
    const canUndo = computed<boolean>(() => core.algebraicMoves.value.length > playerIndex);

    let search: AbortController | null = null;

    core.playerInFrontIndex.value = playerIndex;

    async function playComputerMove(): Promise<void> {
        if (!isComputerTurn.value || search) return;

        const currentSearch = new AbortController();
        const budget: number = getTimeBudget();
        search = currentSearch;
        hasEngineError.value = false;

        try {
            const [result] = await Promise.all([
                StockfishService.search(getRequest(budget), currentSearch.signal),
                new Promise((resolve) => setTimeout(resolve, Math.min(minimumDelay, budget))),
            ]);
            if (currentSearch.signal.aborted) return;

            const move: string | null = pickEngineMove(result, spread);
            search = null;
            if (move) core.tryMove(move.slice(0, 2), move.slice(2, 4), move[4] as PromotionPiece | undefined);
            playPremove();
        } catch (error) {
            if (currentSearch.signal.aborted) return;

            search = null;
            hasEngineError.value = true;
            console.error("The computer could not play.", error);
        }
    }

    function getTimeBudget(): number {
        const remainingTime: number | undefined = remainingTimes.value?.[computerIndex];
        if (remainingTime === undefined) return Infinity;

        return remainingTime / 30 + (core.timeControl.value?.increment ?? 0) * 500;
    }

    function getRequest(budget: number): EngineRequest {
        const [start, ...entries] = core.history.value;

        return {
            fen: start!.fen,
            moves: entries.map(({ move }) => getUciMove(move as Move, isFischerRandom)),
            isFischerRandom,
            lineCount: spread ? candidateCount : 1,
            elo,
            depth,
            time: time ? Math.max(20, Math.round(Math.min(time, budget))) : undefined,
        };
    }

    function stopSearch(): void {
        search?.abort();
        search = null;
    }

    function playMove(from: string, to: string, promotion?: PromotionPiece): void {
        if (isComputerTurn.value) return;

        core.tryMove(from, to, promotion);
        playComputerMove();
    }

    function undoMove(): void {
        if (!canUndo.value) return;

        const halfmoveCount: number = isComputerTurn.value ? 1 : 2;
        stopSearch();
        cancelPremove();
        hasEngineError.value = false;
        for (let i = 0; i < halfmoveCount; i++) core.cancelLastMove();
    }

    function resign(): void {
        const outcome: GameOutcome = { state: "resignation", winner: computerIndex === 0 ? "w" : "b" };

        stopSearch();
        core.outcome.value = outcome;
        store.storeOutcome(outcome);
    }

    watch(
        () => core.status.value.state,
        (state) => {
            if (state !== "ongoing") stopSearch();
        },
    );

    onMounted(playComputerMove);

    onBeforeUnmount(() => {
        stopSearch();
        if (isComputerTurn.value) pauseClock();
    });

    return {
        ...core,
        playerNames,
        canMove,
        canPremove,
        premove,
        setPremove,
        cancelPremove,
        canUndo,
        hasEngineError,
        tryMove: playMove,
        undoMove,
        resign,
        retry: playComputerMove,
    };
}
