import { chess } from "@primechess/chess-lib";
import type { PromotionPiece } from "@primechess/types";
import type { UnwrapNestedRefs } from "vue";
import type { ChessGame } from "~/types/ChessGame";
import type { AnalyzedLine } from "~/types/GameAnalysis";

export function useLinePreview(game: ChessGame, analysis: UnwrapNestedRefs<ReturnType<typeof useGameAnalysis>>) {
    const activeMove = ref<{ lineIndex: number; moveIndex: number } | null>(null);
    const line = computed<AnalyzedLine | null>(() =>
        activeMove.value ? (analysis.activePosition?.lines[activeMove.value.lineIndex] ?? null) : null,
    );

    const preview = computed(() => {
        const initialFen: string | undefined = game.history[0]?.fen;
        if (!activeMove.value || !line.value || !initialFen) return null;

        const { moveIndex } = activeMove.value;
        const previewedGame = analysis.isFischerRandom
            ? chess.fischerRandomFromFen(initialFen)
            : chess.fromFen(initialFen);

        for (const { move } of game.history.slice(1, game.activeHalfmoveIndex + 1)) {
            if (move) previewedGame.tryMove(move.fromSquare, move.toSquare, move.promotion);
        }

        for (const move of line.value.moves.slice(0, moveIndex + 1)) {
            previewedGame.tryMove(move.slice(0, 2), move.slice(2, 4), move[4] as PromotionPiece | undefined);
        }

        const { move, checkedSquare } = previewedGame.getHistory().at(-1)!;

        return {
            squares: previewedGame.getChessboard().getSquares(),
            material: previewedGame.getMaterial(),
            activeMove: move,
            checkedSquare,
            label: getMoveLabel(move?.algebraic ?? "", game.activeHalfmoveIndex + moveIndex + 1),
            evaluation: line.value,
            nextMove: line.value.moves[moveIndex + 1] ?? null,
        };
    });

    function showMove(lineIndex: number, moveIndex: number): void {
        activeMove.value = { lineIndex, moveIndex };
    }

    function close(): void {
        activeMove.value = null;
    }

    function goToMove(halfmoveIndex: number): void {
        close();
        game.goToMove(halfmoveIndex);
    }

    function goToFirstMove(): void {
        if (activeMove.value) close();
        else game.goToFirstMove();
    }

    function goToPreviousMove(): void {
        if (!activeMove.value) game.goToPreviousMove();
        else if (activeMove.value.moveIndex === 0) close();
        else activeMove.value.moveIndex--;
    }

    function goToNextMove(): void {
        if (!activeMove.value) game.goToNextMove();
        else if (preview.value?.nextMove) activeMove.value.moveIndex++;
    }

    function goToLastMove(): void {
        if (!activeMove.value) game.goToLastMove();
        else if (line.value) activeMove.value.moveIndex = line.value.moves.length - 1;
    }

    watch([() => game.activeHalfmoveIndex, () => analysis.result], close);

    return {
        activeMove,
        preview,
        showMove,
        close,
        goToMove,
        goToFirstMove,
        goToPreviousMove,
        goToNextMove,
        goToLastMove,
    };
}
