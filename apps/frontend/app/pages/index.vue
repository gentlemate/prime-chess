<script setup lang="ts">
import ArrowRight from "@primeicons/vue/arrow-right";
import Bolt from "@primeicons/vue/bolt";
import Desktop from "@primeicons/vue/desktop";
import FaceSmile from "@primeicons/vue/face-smile";
import Flag from "@primeicons/vue/flag";
import Sync from "@primeicons/vue/sync";
import Trash from "@primeicons/vue/trash";
import { ChessVariant } from "@primechess/types";
import { gsap } from "gsap";

definePageMeta({ title: "Home" });

const store = useChessStore();
const { createLocalGame } = useCreateGame();
const { confirmDiscard, confirmResign, resignGame } = useLeaveGame();
const { liveGames, now } = useLiveGames();
const replay = reactive(useReplay(operaGame, 17));

const isHydrating: boolean = useNuxtApp().isHydrating ?? false;
const pageEl = ref<HTMLElement | null>(null);

const quickStarts = [
    {
        title: "Play a friend",
        description: "Create an online game, then share the link.",
        icon: markRaw(FaceSmile),
        start: () => navigateTo({ path: "/play", query: { opponent: "friend" } }),
    },
    {
        title: "Local game",
        description: "Two players on the same screen.",
        icon: markRaw(Desktop),
        start: () => createLocalGame(ChessVariant.Standard),
    },
    {
        title: "Fischer random",
        description: "Same screen, with a shuffled back rank.",
        icon: markRaw(Sync),
        start: () => createLocalGame(ChessVariant.FischerRandom),
    },
];

const currentGame = computed(() => {
    const game = store.liveGame;
    if (!game) return null;

    const moveCount: number = Math.ceil(game.state.moves.length / 2);

    return {
        id: game.id,
        isLocal: game.type === "local",
        to: game.type === "local" ? "/games/local" : `/games/${game.id}`,
        type: game.type === "local" ? "Local game" : "Online game",
        moves: moveCount === 1 ? "1 move played" : `${moveCount} moves played`,
    };
});

const replayMove = computed<string>(() =>
    replay.activeMove?.algebraic ? getMoveLabel(replay.activeMove.algebraic, replay.halfmoveIndex) : "Start",
);

useAnimations(pageEl, () => {
    if (!isHydrating) {
        gsap.from(".reveal", { y: 18, opacity: 0, duration: 0.45, ease: "power3.out", stagger: 0.07 });
    }
});
</script>

<template>
    <div ref="pageEl" class="mx-auto grid w-full max-w-370 gap-5 p-4 lg:p-6">
        <Card
            class="reveal border-surface-800 overflow-hidden border bg-[radial-gradient(38rem_24rem_at_76%_62%,color-mix(in_srgb,var(--p-primary-500)_16%,transparent),transparent_70%)]!"
            :pt="{ body: { class: 'p-0!' }, content: { class: 'grid lg:min-h-100 lg:grid-cols-2' } }"
        >
            <template #content>
                <div class="flex flex-col items-start justify-center gap-5 p-6 lg:p-11">
                    <h1 class="text-4xl font-bold tracking-tighter text-white xl:text-6xl">Your move</h1>
                    <p class="text-surface-400 max-w-md text-base">
                        Share a link to a friend, or play side by side on one screen.
                    </p>
                    <Button size="large" class="font-semibold!" @click="navigateTo('/play')">
                        <Bolt />
                        Create a game
                    </Button>
                    <div class="flex flex-wrap gap-2">
                        <Tag severity="success">Replay: Opera Game, 1858</Tag>
                        <Tag severity="info">{{ replayMove }}</Tag>
                        <Tag v-if="replay.isFinished" severity="danger">Checkmate</Tag>
                    </div>
                </div>
                <ReplayBoard :replay="replay" />
            </template>
        </Card>

        <Card
            v-if="currentGame"
            class="reveal border-surface-800 border"
            :pt="{ content: { class: 'flex flex-wrap items-center gap-4' } }"
        >
            <template #content>
                <span class="bg-primary-400 size-2 shrink-0 rounded-full"></span>
                <div class="flex-1">
                    <h2 class="text-surface-100 text-lg font-semibold">Continue your game</h2>
                    <p class="text-surface-400 text-sm">{{ currentGame.type }}, {{ currentGame.moves }}</p>
                </div>
                <div class="flex gap-2">
                    <Button v-if="currentGame.isLocal" severity="danger" variant="outlined" @click="confirmDiscard()">
                        <Trash />
                        Discard
                    </Button>
                    <Button
                        v-else
                        severity="danger"
                        variant="outlined"
                        @click="confirmResign(() => resignGame(currentGame!.id))"
                    >
                        <Flag />
                        Resign
                    </Button>
                    <Button severity="secondary" variant="outlined" @click="navigateTo(currentGame.to)">
                        Continue
                        <ArrowRight />
                    </Button>
                </div>
            </template>
        </Card>

        <ConfirmModal />

        <section class="grid gap-5 md:grid-cols-3">
            <Card
                v-for="quickStart in quickStarts"
                :key="quickStart.title"
                class="reveal border-surface-800 border"
                :pt="{ body: { class: 'flex-1' }, content: { class: 'flex-1' } }"
            >
                <template #title>
                    <span class="bg-primary/15 text-primary mb-3 grid size-10 place-items-center rounded-lg">
                        <component :is="quickStart.icon" />
                    </span>
                    <h2>{{ quickStart.title }}</h2>
                </template>
                <template #content>
                    <p class="text-surface-400 text-sm">{{ quickStart.description }}</p>
                </template>
                <template #footer>
                    <Button
                        severity="secondary"
                        variant="outlined"
                        fluid
                        class="mt-2"
                        :aria-label="`Play: ${quickStart.title}`"
                        @click="quickStart.start"
                    >
                        Play
                    </Button>
                </template>
            </Card>
        </section>

        <section v-if="liveGames.length > 0" class="grid gap-4" aria-labelledby="live-games">
            <h2 id="live-games" class="flex items-center gap-2.5 text-xl font-semibold text-white">
                <span class="bg-primary-400 size-2 shrink-0 rounded-full motion-safe:animate-pulse"></span>
                Live now
            </h2>
            <div class="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-3">
                <LiveGameCard v-for="game in liveGames" :key="game.id" :game="game" :now="now" />
            </div>
        </section>
    </div>
</template>
