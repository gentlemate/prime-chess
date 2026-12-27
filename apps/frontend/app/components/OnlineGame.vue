<script setup lang="ts">
import Flag from "@primeicons/vue/flag";
import Times from "@primeicons/vue/times";
import { drawOfferMoveCount } from "@primechess/types";

const props = defineProps<{
    gameId: string;
}>();

const game = reactive(useOnlineGame(props.gameId));
const { confirmAbort, confirmResign } = useLeaveGame();
const { isSearching, hasSearchError, search, stopSearching } = useMatchmaking();
const drawOfferHint = `Available after ${drawOfferMoveCount / 2} moves each`;

const isFinished = computed<boolean>(() => game.playerIndex !== undefined && game.status.state !== "ongoing");
const isRematchIdle = computed<boolean>(
    () => game.canRematch && !game.rematchGameId && !game.isRematchOffered && !game.isRematchReceived,
);
const newGame = computed(() => ({
    label: game.status.state === "aborted" && game.isPublic ? "Find an opponent" : "New game",
    isSecondary: game.canRematch,
    isSearching: isSearching.value,
    hasError: hasSearchError.value,
}));

async function searchNewGame(): Promise<void> {
    const { isPublic, isSpectating, variant, timeControl, isRated } = game;

    if (isPublic && !isSpectating && timeControl) await search({ variant, timeControl, isRated, ratingRange: null });
    else await navigateTo("/play");
}

useGameTitle(game);
</script>

<template>
    <NotFound
        v-if="game.isMissing"
        title="Game not found"
        description="It does not exist, or it is no longer available."
    />
    <GameView v-else :game="game" :player-index="game.playerIndex">
        <template v-if="game.isPlaying" #actions>
            <Card
                v-if="game.isDrawReceived"
                class="border-surface-800 border"
                :pt="{ content: { class: 'flex flex-wrap items-center gap-2' } }"
            >
                <template #content>
                    <span class="flex-1 font-medium text-white">Your opponent offers a draw</span>
                    <Button size="small" @click="game.offerDraw">Accept</Button>
                    <Button size="small" severity="secondary" variant="outlined" @click="game.declineDraw">
                        Decline
                    </Button>
                </template>
            </Card>
            <div class="grid grid-cols-2 gap-2">
                <span v-tooltip.top="game.canOfferDraw ? undefined : drawOfferHint" class="grid">
                    <Button
                        severity="secondary"
                        variant="outlined"
                        :disabled="!game.canOfferDraw || game.isDrawOffered || game.isDrawReceived"
                        :aria-description="game.canOfferDraw ? undefined : drawOfferHint"
                        class="disabled:pointer-events-none"
                        @click="game.offerDraw"
                    >
                        {{ game.isDrawOffered ? "Draw offered" : "Offer draw" }}
                    </Button>
                </span>
                <Button v-if="game.canAbort" severity="danger" variant="outlined" @click="confirmAbort(game.abort)">
                    <Times />
                    Abort
                </Button>
                <Button v-else severity="danger" variant="outlined" @click="confirmResign(game.resign)">
                    <Flag />
                    Resign
                </Button>
            </div>
            <ConfirmModal />
        </template>
        <template v-else-if="isFinished || game.canRematch" #actions>
            <div :class="['grid gap-2', { 'grid-cols-2': isFinished && isRematchIdle && !newGame.isSearching }]">
                <GameRematch v-if="game.canRematch" :game="game" />
                <NewGame v-if="isFinished" v-bind="newGame" @search="searchNewGame" @cancel="stopSearching" />
            </div>
        </template>
        <template v-if="game.canRematch" #rematch>
            <GameRematch :game="game" />
        </template>
        <template #newGame>
            <NewGame
                v-bind="newGame"
                :class="['flex-1', newGame.isSearching ? 'basis-full' : 'basis-2/5']"
                @search="searchNewGame"
                @cancel="stopSearching"
            />
        </template>
    </GameView>
</template>
