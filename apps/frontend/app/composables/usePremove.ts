import type { Premove } from "~/types/ChessGame";

interface PremoveOptions {
    isPlaying: Ref<boolean>;
    isYourTurn: Ref<boolean>;
    isLastMoveShown: Ref<boolean>;
    playMove: (from: string, to: string) => unknown;
}

export function usePremove({ isPlaying, isYourTurn, isLastMoveShown, playMove }: PremoveOptions) {
    const { arePremovesEnabled } = useSettings();
    const plannedPremove = ref<Premove | null>(null);

    const canPremove = computed<boolean>(
        () => isLastMoveShown.value && isPlaying.value && !isYourTurn.value && arePremovesEnabled(),
    );
    const premove = computed<Premove | null>(() => (canPremove.value ? plannedPremove.value : null));

    watch([isPlaying, arePremovesEnabled], ([isPlayingNow, areEnabled]) => {
        if (!isPlayingNow || !areEnabled) cancelPremove();
    });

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

    return { canPremove, premove, setPremove, cancelPremove, playPremove };
}
