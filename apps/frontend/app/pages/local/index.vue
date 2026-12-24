<script setup lang="ts">
import Undo from "@primeicons/vue/undo";

definePageMeta({
    title: "Local game",
    middleware: "game-exists",
});

const game = reactive(useChessLocal());
</script>

<template>
    <GameView :game="game">
        <template #actions="{ isLastMove }">
            <Button
                variant="outlined"
                severity="secondary"
                :disabled="!isLastMove || game.algebraicMoves.length === 0 || game.outcome !== null"
                @click="game.cancelLastMove"
            >
                <Undo />
                Undo move
            </Button>
        </template>
    </GameView>
</template>
