<script setup lang="ts">
import type { GameState } from "@primechess/types";
import Trash from "@primeicons/vue/trash";

defineProps<{
    state: GameState;
}>();

const { confirmDiscard } = useLeaveGame();
</script>

<template>
    <ContinueGame
        to="/games/local"
        title="Local game"
        :text="state.moves.length % 2 === 0 ? 'White to move' : 'Black to move'"
        :variant="state.variant"
        :time-control="state.timeControl"
    >
        <Button severity="danger" variant="outlined" @click="confirmDiscard()">
            <Trash />
            Discard
        </Button>
    </ContinueGame>
</template>
