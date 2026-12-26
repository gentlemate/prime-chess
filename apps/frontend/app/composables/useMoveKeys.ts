import type { ChessGame } from "~/types/ChessGame";

type MoveNavigation = Pick<ChessGame, "goToFirstMove" | "goToPreviousMove" | "goToNextMove" | "goToLastMove">;

export function useMoveKeys(game: MoveNavigation): void {
    const actions: Record<string, () => void> = {
        ArrowLeft: () => game.goToPreviousMove(),
        ArrowRight: () => game.goToNextMove(),
        ArrowUp: () => game.goToFirstMove(),
        ArrowDown: () => game.goToLastMove(),
    };

    const onKeydown = (event: KeyboardEvent): void => {
        const action = actions[event.key];
        if (!action || event.defaultPrevented) return;
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (
            event.target instanceof Element &&
            event.target.closest("input, textarea, select, [contenteditable], [role='dialog'], [role='alertdialog']")
        ) {
            return;
        }

        event.preventDefault();
        action();
    };

    onMounted(() => window.addEventListener("keydown", onKeydown));
    onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));
}
