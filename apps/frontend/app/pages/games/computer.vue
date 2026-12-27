<script setup lang="ts">
definePageMeta({
    title: "Game against the computer",
    middleware: "game-exists",
});

const store = useChessStore();
</script>

<template>
    <ComputerGame v-if="store.game?.computer" :key="store.game.id" v-bind="store.game.computer" />
</template>
