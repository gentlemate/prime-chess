import type { ChessGame } from "~/types/ChessGame";

interface GameTitle {
    path: string;
    title: string | null;
}

export const useCurrentGameTitle = () => useState<GameTitle | null>("game-title", () => null);

export function useGameTitle(game: ChessGame & { playerIndex?: number }): void {
    const { path } = useRoute();
    const currentTitle = useCurrentGameTitle();

    const title = computed<string | null>(() =>
        getGameTitle(game.playerNames ?? [], game.playerIndex, game.timeControl),
    );

    onMounted(() => {
        watch(
            title,
            (value) => {
                currentTitle.value = { path, title: value };
            },
            { immediate: true },
        );
    });
}
