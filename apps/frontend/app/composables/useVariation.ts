import { chess, type Chess } from "@primechess/chess-lib";
import type { PromotionPiece } from "@primechess/types";
import type { UnwrapNestedRefs } from "vue";
import type { ChessGame } from "~/types/ChessGame";
import type { AnalyzedLine, AnalyzedPosition, Evaluation } from "~/types/GameAnalysis";

export function useVariation(game: ChessGame, analysis: UnwrapNestedRefs<ReturnType<typeof useGameAnalysis>>) {
    const moves = ref<string[]>([]);
    const moveCount = ref<number>(0);
    const lineMove = ref<{ lineIndex: number; moveIndex: number } | null>(null);
    const analyzedPositions = ref<Record<string, AnalyzedPosition>>({});
    const hasError = ref<boolean>(false);
    const evaluation = ref<Evaluation | null>(null);
    let search: AbortController | null = null;

    const isActive = computed<boolean>(() => moves.value.length > 0 || lineMove.value !== null);
    const variationPosition = computed(() => createGame(moves.value.slice(0, moveCount.value)).getHistory().at(-1)!);
    const position = computed<AnalyzedPosition | null>(() =>
        moveCount.value === 0
            ? analysis.activePosition
            : (analyzedPositions.value[variationPosition.value.fen] ?? null),
    );
    const line = computed<AnalyzedLine | null>(() =>
        lineMove.value ? (position.value?.lines[lineMove.value.lineIndex] ?? null) : null,
    );
    const shownMoves = computed<string[]>(() => [
        ...moves.value.slice(0, moveCount.value),
        ...(line.value?.moves.slice(0, lineMove.value!.moveIndex + 1) ?? []),
    ]);

    const view = computed(() => {
        if (!analysis.result) return null;

        const shownGame: Chess = createGame(shownMoves.value);
        const { move, checkedSquare } = shownGame.getHistory().at(-1)!;
        const halfmoveIndex: number = game.activeHalfmoveIndex + shownMoves.value.length;

        return {
            squares: shownGame.getChessboard().getSquares(),
            legalMoves: shownGame.getLegalMoves(),
            material: shownGame.getMaterial(),
            activeMove: move,
            checkedSquare,
            label: shownMoves.value.length > 0 && move ? getMoveLabel(move.algebraic ?? "", halfmoveIndex) : null,
        };
    });

    const suggestedMove = computed<string | null>(() => {
        const move: string | undefined = lineMove.value
            ? line.value?.moves[lineMove.value.moveIndex + 1]
            : position.value?.lines[0]?.moves[0];

        return move ?? null;
    });

    const algebraicMoves = computed<string[]>(() => {
        const fen: string | undefined = game.history[game.activeHalfmoveIndex]?.fen;

        return fen ? getAlgebraicLine(fen, moves.value, analysis.isFischerRandom) : [];
    });

    const isFirstMove = computed<boolean>(
        () => !lineMove.value && moveCount.value === 0 && game.activeHalfmoveIndex === 0,
    );
    const isLastMove = computed<boolean>(() => {
        if (lineMove.value) return lineMove.value.moveIndex >= (line.value?.moves.length ?? 0) - 1;
        if (moves.value.length > 0) return moveCount.value === moves.value.length;

        return game.activeHalfmoveIndex === game.algebraicMoves.length;
    });

    function createGame(variation: string[]): Chess {
        const initialFen: string = game.history[0]!.fen;
        const createdGame: Chess = analysis.isFischerRandom
            ? chess.fischerRandomFromFen(initialFen)
            : chess.fromFen(initialFen);

        for (const { move } of game.history.slice(1, game.activeHalfmoveIndex + 1)) {
            if (move) createdGame.tryMove(move.fromSquare, move.toSquare, move.promotion);
        }

        for (const move of variation) {
            createdGame.tryMove(move.slice(0, 2), move.slice(2, 4), move[4] as PromotionPiece | undefined);
        }

        return createdGame;
    }

    function playMove(from: string, to: string, promotion?: PromotionPiece): void {
        const move = createGame(shownMoves.value).tryMove(from, to, promotion);
        if (!move) return;

        const uciMove: string = getUciMove(move, analysis.isFischerRandom);

        if (!isActive.value && move.algebraic === game.algebraicMoves[game.activeHalfmoveIndex]) {
            game.goToNextMove();
        } else if (!lineMove.value && moves.value[moveCount.value] === uciMove) {
            moveCount.value++;
        } else {
            moves.value = [...shownMoves.value, uciMove];
            moveCount.value = moves.value.length;
            lineMove.value = null;
        }
    }

    function showMove(count: number): void {
        lineMove.value = null;
        moveCount.value = count;
    }

    function showLineMove(lineIndex: number, moveIndex: number): void {
        lineMove.value = { lineIndex, moveIndex };
    }

    function close(): void {
        moves.value = [];
        showMove(0);
    }

    function goToMove(halfmoveIndex: number): void {
        close();
        game.goToMove(halfmoveIndex);
    }

    function goToFirstMove(): void {
        if (lineMove.value) lineMove.value = null;
        else if (moveCount.value > 0) moveCount.value = 0;
        else game.goToFirstMove();
    }

    function goToPreviousMove(): void {
        if (lineMove.value) {
            if (lineMove.value.moveIndex === 0) lineMove.value = null;
            else lineMove.value.moveIndex--;
        } else if (moveCount.value > 0) moveCount.value--;
        else game.goToPreviousMove();
    }

    function goToNextMove(): void {
        if (isLastMove.value) return;
        if (lineMove.value) lineMove.value.moveIndex++;
        else if (moves.value.length > 0) moveCount.value++;
        else game.goToNextMove();
    }

    function goToLastMove(): void {
        if (lineMove.value) lineMove.value.moveIndex = Math.max(0, (line.value?.moves.length ?? 0) - 1);
        else if (moves.value.length > 0) moveCount.value = moves.value.length;
        else game.goToLastMove();
    }

    async function analyzePosition(): Promise<void> {
        search?.abort();
        search = null;
        hasError.value = false;
        if (!analysis.result || position.value) return;

        const currentSearch = new AbortController();
        const { fen, checkedSquare } = variationPosition.value;
        search = currentSearch;

        try {
            analyzedPositions.value[fen] = await analysis.analyzePosition({ fen, checkedSquare }, currentSearch.signal);
        } catch (error) {
            if (currentSearch.signal.aborted) return;

            hasError.value = true;
            console.error("Failed to analyze the position.", error);
        }
    }

    watch([() => game.activeHalfmoveIndex, () => analysis.result], close);

    watch([moves, moveCount], analyzePosition);

    watch(
        () => line.value ?? position.value,
        (shownEvaluation) => {
            if (shownEvaluation || !analysis.result) evaluation.value = shownEvaluation;
        },
        { immediate: true },
    );

    onBeforeUnmount(() => search?.abort());

    return {
        isActive,
        moveCount,
        lineMove,
        hasError,
        evaluation,
        position,
        view,
        suggestedMove,
        algebraicMoves,
        isFirstMove,
        isLastMove,
        playMove,
        showMove,
        showLineMove,
        close,
        goToMove,
        goToFirstMove,
        goToPreviousMove,
        goToNextMove,
        goToLastMove,
        analyzePosition,
    };
}
