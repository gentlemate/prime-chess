<script setup lang="ts">
import Bolt from "@primeicons/vue/bolt";
import Flag from "@primeicons/vue/flag";
import Refresh from "@primeicons/vue/refresh";
import Undo from "@primeicons/vue/undo";

const props = defineProps<{
    level: number;
    playerIndex: number;
}>();

const game = reactive(useComputerGame(props.level, props.playerIndex));
const { createComputerGame } = useCreateGame();
const { confirmResign } = useLeaveGame();

const playAgain = (): Promise<void> =>
    createComputerGame(game.variant, game.timeControl, props.playerIndex === 0 ? "black" : "white", props.level);

const createNewGame = () => navigateTo({ path: "/play", query: { opponent: "computer" } });

useGameTitle(reactive({ ...toRefs(game), playerIndex: props.playerIndex }));
</script>

<template>
    <GameView :game="game" :player-index="playerIndex">
        <template #actions="{ isLastMove }">
            <Message v-if="game.hasEngineError" severity="error">
                <span class="flex flex-wrap items-center gap-2">
                    The computer could not play.
                    <Button size="small" severity="danger" variant="outlined" @click="game.retry">Try again</Button>
                </span>
            </Message>
            <div v-if="game.status.state === 'ongoing'" class="grid grid-cols-2 gap-2">
                <Button
                    variant="outlined"
                    severity="secondary"
                    :disabled="!isLastMove || !game.canUndo"
                    @click="game.undoMove"
                >
                    <Undo />
                    Undo move
                </Button>
                <Button severity="danger" variant="outlined" @click="confirmResign(game.resign)">
                    <Flag />
                    Resign
                </Button>
                <ConfirmModal />
            </div>
            <div v-else class="grid grid-cols-2 gap-2">
                <Button class="font-semibold!" @click="playAgain">
                    <Refresh />
                    Rematch
                </Button>
                <Button severity="secondary" variant="outlined" class="font-semibold!" @click="createNewGame">
                    <Bolt />
                    New game
                </Button>
            </div>
        </template>
        <template #rematch>
            <Button fluid class="font-semibold!" @click="playAgain">
                <Refresh />
                Rematch
            </Button>
        </template>
        <template #newGame>
            <Button
                severity="secondary"
                variant="outlined"
                class="flex-1 basis-2/5 font-semibold!"
                @click="createNewGame"
            >
                <Bolt />
                New game
            </Button>
        </template>
    </GameView>
</template>
