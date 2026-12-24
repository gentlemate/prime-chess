<script setup lang="ts">
definePageMeta({ title: "Online game" });

const route = useRoute();
const gameId: string = route.params.id as string;

const game = reactive(useChessOnline(gameId));
</script>

<template>
    <GameView :game="game" :player-index="game.playerIndex" />
</template>
