<script setup lang="ts">
import type { GameState } from "@primechess/types";
import Flag from "@primeicons/vue/flag";
import Times from "@primeicons/vue/times";

const props = defineProps<{
    gameId: string;
    state: GameState;
}>();

const store = useChessStore();
const game = reactive(useOnlineGame(props.gameId));
const { clocks, firstMoveTime } = useGameClock(game);
const { confirmAbort, confirmResign, abortGame, resignGame } = useLeaveGame();

const opponentIndex = computed<number>(() => 1 - (game.playerIndex ?? 0));
const opponentName = computed<string | null>(() => game.playerNames[opponentIndex.value] ?? null);
const isYourTurn = computed<boolean>(() => game.isPlaying && game.activePlayerIndex === game.playerIndex);
const result = computed(() => getGameResult(game.status, game.playerIndex));

const title = computed<string>(() => {
    if (result.value) return `${result.value.title} against ${opponentName.value}`;

    return getGameTitle(game.playerNames, game.playerIndex, game.timeControl) ?? "Your game";
});

const text = computed<string>(() => {
    if (result.value) return result.value.reason;
    if (game.isWaiting) return "Waiting for your friend";
    if (!game.isPlaying) return "In progress";

    const turn: string = isYourTurn.value ? "Your turn" : `${opponentName.value} to move`;
    if (firstMoveTime.value !== null) return `${turn}, ${formatDuration(firstMoveTime.value)} left for the first move`;

    const time: number | undefined = clocks.value[game.activePlayerIndex]?.time;

    return game.clock && time !== undefined ? `${turn}, ${formatDuration(time)} left` : turn;
});

function abort(): void {
    if (game.isWaiting) store.clearGame();
    else abortGame(props.gameId);
}

watch([() => game.status.state, () => store.game], ([state]) => {
    store.setFinished(state !== "ongoing");
});
</script>

<template>
    <ContinueGame
        :to="`/games/${gameId}`"
        :title="title"
        :rating="game.playerRatings[opponentIndex]"
        :text="text"
        :variant="state.variant"
        :time-control="state.timeControl"
        :is-rated="game.isRated"
        :is-your-turn="isYourTurn"
        :is-finished="result !== null"
    >
        <Button v-if="game.canAbort" severity="danger" variant="outlined" @click="confirmAbort(abort)">
            <Times />
            Abort
        </Button>
        <Button v-else severity="danger" variant="outlined" @click="confirmResign(() => resignGame(gameId))">
            <Flag />
            Resign
        </Button>
    </ContinueGame>
</template>
