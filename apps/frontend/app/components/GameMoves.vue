<script setup lang="ts">
import type { Opening } from "@primechess/chess-lib/openings";
import type { ChessGame } from "~/types/ChessGame";
import type { GradedMove } from "~/types/GameAnalysis";

defineProps<{
    game: ChessGame;
    opening: Opening | null;
    grades?: GradedMove[];
}>();

const emit = defineEmits<{
    (e: "goToMove", index: number): void;
}>();
</script>

<template>
    <template v-if="game.algebraicMoves.length > 0">
        <GameOpening v-if="opening" :opening="opening" class="mb-3" />
        <MoveHistory
            class="min-h-0 flex-1 max-lg:max-h-60"
            :algebraic-moves="game.algebraicMoves"
            :grades="grades"
            :active-halfmove-index="game.activeHalfmoveIndex"
            @go-to-move="emit('goToMove', $event)"
        />
    </template>
    <p v-else class="text-surface-400 text-sm">No moves yet. White starts.</p>
</template>
