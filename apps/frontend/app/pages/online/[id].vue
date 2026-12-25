<script setup lang="ts">
import Flag from "@primeicons/vue/flag";

definePageMeta({ title: "Online game" });

const route = useRoute();
const gameId: string = route.params.id as string;

const game = reactive(useChessOnline(gameId));
const confirm = useConfirm();

const confirmResign = (): void => {
    confirm.require({
        header: "Resign the game?",
        message: "Your opponent will win.",
        acceptProps: { label: "Resign", severity: "danger" },
        rejectProps: { label: "Keep playing", severity: "secondary", variant: "outlined" },
        accept: game.resign,
    });
};
</script>

<template>
    <GameView :game="game" :player-index="game.playerIndex">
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
                <Button
                    severity="secondary"
                    variant="outlined"
                    :disabled="game.isDrawOffered || game.isDrawReceived"
                    @click="game.offerDraw"
                >
                    {{ game.isDrawOffered ? "Draw offered" : "Offer draw" }}
                </Button>
                <Button severity="danger" variant="outlined" @click="confirmResign">
                    <Flag />
                    Resign
                </Button>
            </div>
            <ConfirmDialog
                class="w-md max-w-[92vw]"
                :pt="{
                    title: { class: 'text-2xl! font-bold! tracking-tighter text-white' },
                    footer: { class: 'grid! grid-cols-2 gap-2! pt-2!' },
                }"
            />
        </template>
    </GameView>
</template>
