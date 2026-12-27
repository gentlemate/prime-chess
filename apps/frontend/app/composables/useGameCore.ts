import {
    ChessVariant,
    type GameOutcome,
    type GameState,
    type PromotionPiece,
    type TimeControl,
} from "@primechess/types";
import { useSettings } from "./useSettings";
import {
    chess,
    Directions,
    type Chess,
    type Chessboard,
    type Direction,
    type GameStatus,
    type HistoryEntry,
    type LegalMoves,
    type Material,
    type Move,
    type Player,
    type Squares,
} from "@primechess/chess-lib";

export function useGameCore(state: GameState | null = null) {
    const { isChessboardSpinAutomatic } = useSettings();

    // Game
    const game = ref<Chess>(initGame(state));
    let players: Player[] = game.value.players;
    const activePlayerIndex = ref<number>(game.value.getActivePlayerIndex());
    const legalMoves = ref<LegalMoves>(game.value.getLegalMoves());
    const premoves = ref<LegalMoves>(game.value.getPremoves());
    const boardStatus = ref<GameStatus>(game.value.getStatus());
    const outcome = ref<GameOutcome | null>(state?.outcome ?? null);
    const status = computed<GameStatus | GameOutcome>(() => outcome.value ?? boardStatus.value);
    const variant = ref<ChessVariant>(state?.variant ?? ChessVariant.Standard);
    const timeControl = ref<TimeControl | null>(state?.timeControl ?? null);
    const canMove = computed<boolean>(() => isActiveMoveTheLast() && status.value.state === "ongoing");

    // History
    const history = ref<HistoryEntry[]>(game.value.getHistory());
    const algebraicMoves = ref<string[]>(history.value.slice(1).map((entry) => entry.move?.algebraic ?? ""));
    const lastHalfmoveIndex = ref<number>(history.value.length - 1);
    const activeHalfmoveIndex = ref<number>(lastHalfmoveIndex.value);
    const fen = computed<string | null>(() => history.value[lastHalfmoveIndex.value]?.fen ?? null);
    const activeMove = computed<Move | null>(() => history.value[activeHalfmoveIndex.value]?.move ?? null);
    const checkedSquare = computed<string | null>(
        () => history.value[activeHalfmoveIndex.value]?.checkedSquare ?? null,
    );
    const material = computed<Material>(() => game.value.getMaterial(activeHalfmoveIndex.value));

    // Board
    const board = ref<Chessboard>(game.value.getChessboard());
    const squares = ref<Squares>(board.value.getSquares());
    const rows = computed<string[]>(() =>
        playerInFrontIndex.value === 0 ? [...board.value.ranks].reverse() : board.value.ranks,
    );
    const columns = computed<string[]>(() =>
        playerInFrontIndex.value === 0 ? board.value.files : [...board.value.files].reverse(),
    );
    const playerInFrontIndex = ref<number>(activePlayerIndex.value);
    const playerInFrontDirection = computed<Direction>(
        () => game.value.players[playerInFrontIndex.value]?.direction ?? Directions.Up,
    );

    function initGame(state: GameState | null = null): Chess {
        if (state?.initialFen) {
            const game: Chess =
                state.variant === ChessVariant.FischerRandom
                    ? chess.fischerRandomFromFen(state.initialFen)
                    : chess.fromFen(state.initialFen);
            for (const move of state.moves) {
                game.tryMove(move.from, move.to, move.promotion);
            }
            return game;
        } else {
            switch (state?.variant) {
                case ChessVariant.FischerRandom:
                    return chess.fischerRandom();
                case ChessVariant.Standard:
                default:
                    return chess.new();
            }
        }
    }

    function loadState(state: GameState) {
        game.value = initGame(state);
        players = game.value.players;
        history.value = game.value.getHistory();
        board.value = game.value.getChessboard();
        outcome.value = state.outcome;
        variant.value = state.variant;
        timeControl.value = state.timeControl;
        activeHalfmoveIndex.value = lastHalfmoveIndex.value;
        updateInternalState();
    }

    function isActiveMoveTheLast(): boolean {
        return activeHalfmoveIndex.value === lastHalfmoveIndex.value;
    }

    function updateInternalState(): void {
        history.value = game.value.getHistory();
        legalMoves.value = game.value.getLegalMoves();
        premoves.value = game.value.getPremoves();
        boardStatus.value = game.value.getStatus();
        activePlayerIndex.value = game.value.getActivePlayerIndex();
        algebraicMoves.value = history.value.slice(1).map((entry) => entry.move?.algebraic ?? "");
        if (isActiveMoveTheLast()) {
            lastHalfmoveIndex.value = history.value.length - 1;
            activeHalfmoveIndex.value = lastHalfmoveIndex.value;
            squares.value = board.value.getSquares();
            if (isChessboardSpinAutomatic()) {
                playerInFrontIndex.value = activePlayerIndex.value;
            }
        } else {
            lastHalfmoveIndex.value = history.value.length - 1;
        }
    }

    function isLegalMove(from: string, to: string): boolean {
        return game.value.isLegalMove(from, to);
    }

    function hasMatingMaterial(color: string): boolean {
        return game.value.hasMatingMaterial(color);
    }

    function tryMove(from: string, to: string, promotion?: PromotionPiece): Move | null {
        const move = game.value.tryMove(from, to, promotion);
        if (move) {
            if (isActiveMoveTheLast()) {
                board.value.carryOutMove(move);
            }
            updateInternalState();
        }
        return move;
    }

    function cancelLastMove(): Move | null {
        const move = game.value.cancelLastMove();
        if (move) {
            if (isActiveMoveTheLast()) {
                board.value.undoMove(move);
            }
            updateInternalState();
        }
        return move;
    }

    function spinChessboard(): void {
        playerInFrontIndex.value = (playerInFrontIndex.value + 1) % game.value.players.length;
    }

    function goToMove(halfmoveIndex: number): void {
        if (
            halfmoveIndex !== activeHalfmoveIndex.value &&
            halfmoveIndex >= 0 &&
            halfmoveIndex <= lastHalfmoveIndex.value
        ) {
            const fen: string | undefined = history.value[halfmoveIndex]?.fen;
            if (fen) {
                board.value.fill(fen);
                squares.value = board.value.getSquares();
                activeHalfmoveIndex.value = halfmoveIndex;
            }
        }
    }

    function goToFirstMove(): void {
        goToMove(0);
    }

    function goToPreviousMove(): void {
        if (activeHalfmoveIndex.value > 0) {
            goToMove(activeHalfmoveIndex.value - 1);
        }
    }

    function goToNextMove(): void {
        if (activeHalfmoveIndex.value < lastHalfmoveIndex.value) {
            goToMove(activeHalfmoveIndex.value + 1);
        }
    }

    function goToLastMove(): void {
        if (activeHalfmoveIndex.value < lastHalfmoveIndex.value) {
            goToMove(lastHalfmoveIndex.value);
        }
    }

    return {
        players,
        activePlayerIndex,
        legalMoves,
        premoves,
        status,
        outcome,
        variant,
        timeControl,
        canMove,
        history,
        algebraicMoves,
        activeHalfmoveIndex,
        fen,
        activeMove,
        checkedSquare,
        material,
        squares,
        rows,
        columns,
        playerInFrontIndex,
        playerInFrontDirection,

        loadState,
        isLegalMove,
        hasMatingMaterial,
        tryMove,
        cancelLastMove,
        spinChessboard,
        goToMove,
        goToFirstMove,
        goToPreviousMove,
        goToNextMove,
        goToLastMove,
    };
}
