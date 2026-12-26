<script setup lang="ts">
import type { SavedGame } from "@primechess/types";

definePageMeta({ title: "Game" });

const route = useRoute();
const gameId: string = route.params.id as string;

const { data: savedGame } = await useApi<SavedGame>(`/games/${gameId}`);
</script>

<template>
    <GameReview v-if="savedGame" :saved-game="savedGame" />
    <OnlineGame v-else :game-id="gameId" />
</template>
