<script setup lang="ts">
import Trash from "@primeicons/vue/trash";
import Undo from "@primeicons/vue/undo";

definePageMeta({
    title: "Local game",
    middleware: "game-exists",
});

const game = reactive(useChessLocal());
const { confirmDiscard } = useLeaveGame();
</script>

<template>
    <GameView :game="game">
        <template #actions="{ isLastMove }">
            <div class="grid auto-cols-fr grid-flow-col gap-2">
                <Button
                    variant="outlined"
                    severity="secondary"
                    :disabled="!isLastMove || game.algebraicMoves.length === 0 || game.outcome !== null"
                    @click="game.cancelLastMove"
                >
                    <Undo />
                    Undo move
                </Button>
                <template v-if="game.status.state === 'ongoing'">
                    <Button severity="danger" variant="outlined" @click="confirmDiscard(() => navigateTo('/'))">
                        <Trash />
                        Discard
                    </Button>
                    <ConfirmModal />
                </template>
            </div>
        </template>
    </GameView>
</template>
