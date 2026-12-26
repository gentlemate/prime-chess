<script setup lang="ts">
import type { ChessGame } from "~/types/ChessGame";

defineProps<{
    game: ChessGame;
}>();
</script>

<template>
    <MoveHistory
        v-if="game.algebraicMoves.length > 0"
        class="min-h-0 flex-1 max-lg:max-h-60"
        :algebraic-moves="game.algebraicMoves"
        :active-halfmove-index="game.activeHalfmoveIndex"
        @go-to-move="game.goToMove"
    />
    <p v-else class="text-surface-400 text-sm">No moves yet. White starts.</p>
</template>
