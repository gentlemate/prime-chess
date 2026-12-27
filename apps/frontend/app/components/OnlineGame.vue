<script setup lang="ts">
import Flag from "@primeicons/vue/flag";
import Times from "@primeicons/vue/times";
import { drawOfferMoveCount } from "@primechess/types";

const props = defineProps<{
    gameId: string;
}>();

const game = reactive(useOnlineGame(props.gameId));
const { confirmAbort, confirmResign } = useLeaveGame();
const drawOfferHint = `Available after ${drawOfferMoveCount / 2} moves each`;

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
        <template v-else-if="game.canRematch" #actions>
            <GameRematch :game="game" />
        </template>
        <template v-if="game.canRematch" #rematch>
            <GameRematch :game="game" />
        </template>
    </GameView>
</template>
