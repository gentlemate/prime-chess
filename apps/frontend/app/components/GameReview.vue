<script setup lang="ts">
import type { SavedGame } from "@primechess/types";

const props = defineProps<{
    savedGame: SavedGame;
}>();

const route = useRoute();
const store = useChessStore();
const game = reactive(useGameReview(props.savedGame));

useGameTitle(game);

onMounted(() => {
    if (store.game?.id === route.params.id) store.setFinished(true);
});
</script>

<template>
    <GameView :game="game" :player-index="game.playerIndex" />
</template>
