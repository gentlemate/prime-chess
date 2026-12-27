<script setup lang="ts">
import type { GameState } from "@primechess/types";
import Flag from "@primeicons/vue/flag";

const props = defineProps<{
    level: number;
    playerIndex: number;
    state: GameState;
}>();

const store = useChessStore();
const { confirmResign } = useLeaveGame();

const computerName = `Stockfish, level ${props.level}`;
const isYourTurn = computed<boolean>(() => props.state.moves.length % 2 === props.playerIndex);
</script>

<template>
    <ContinueGame
        to="/games/computer"
        :title="getGameTitle([computerName, computerName], playerIndex, state.timeControl)!"
        :text="isYourTurn ? 'Your turn' : 'Stockfish to move'"
        :variant="state.variant"
        :time-control="state.timeControl"
        :is-your-turn="isYourTurn"
    >
        <Button severity="danger" variant="outlined" @click="confirmResign(store.clearGame)">
            <Flag />
            Resign
        </Button>
    </ContinueGame>
</template>
