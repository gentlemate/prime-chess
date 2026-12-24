<script setup lang="ts">
import ArrowRight from "@primeicons/vue/arrow-right";
import Bolt from "@primeicons/vue/bolt";
import Desktop from "@primeicons/vue/desktop";
import FaceSmile from "@primeicons/vue/face-smile";
import Sync from "@primeicons/vue/sync";
import { ChessVariant } from "@primechess/types";
import { gsap } from "gsap";

definePageMeta({ title: "Home" });

const store = useChessStore();
const { isLoading, hasError, createLocalGame, createOnlineGame } = useCreateGame();
const { rows, columns, squares, activeMove, checkedSquare, halfmoveIndex, isFinished, playerInFrontDirection } =
    useReplay(operaGame, 17);

const isHydrating: boolean = useNuxtApp().isHydrating ?? false;
const pageEl = ref<HTMLElement | null>(null);

const quickStarts = [
    {
        title: "Play a friend",
        description: "Create an online game, then share the link.",
        icon: markRaw(FaceSmile),
        start: () => createOnlineGame(ChessVariant.Standard),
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
    if (!store.game) return null;

    const moveCount: number = Math.ceil(store.game.state.moves.length / 2);

    return {
        to: store.game.type === "local" ? "/local" : `/online/${store.game.id}`,
        type: store.game.type === "local" ? "Local game" : "Online game",
        moves: moveCount === 1 ? "1 move played" : `${moveCount} moves played`,
    };
});

const replayMove = computed<string>(() =>
    activeMove.value?.algebraic ? getMoveLabel(activeMove.value.algebraic, halfmoveIndex.value) : "Start",
);

useAnimations(pageEl, () => {
    if (!isHydrating) {
        gsap.from(".reveal", { y: 18, opacity: 0, duration: 0.45, ease: "power3.out", stagger: 0.07 });
    }

    const sway = { ease: "sine.inOut", repeat: -1, yoyo: true };
    gsap.to(".hero-board", { rotation: 14, duration: 7, ...sway });
    gsap.to(".hero-board", { rotationX: 32, yPercent: -2, duration: 4.5, ...sway });

    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const tilt = (x: number, y: number): void => {
        gsap.to(".hero-tilt", {
            rotationX: -y * 16,
            rotationY: x * 16,
            duration: 0.8,
            ease: "power3.out",
            overwrite: true,
        });
    };

    const followPointer = (event: PointerEvent): void => {
        tilt(event.clientX / window.innerWidth - 0.5, event.clientY / window.innerHeight - 0.5);
    };

    const resetTilt = (): void => {
        tilt(0, 0);
    };

    window.addEventListener("pointermove", followPointer);
    document.documentElement.addEventListener("pointerleave", resetTilt);

    return () => {
        window.removeEventListener("pointermove", followPointer);
        document.documentElement.removeEventListener("pointerleave", resetTilt);
    };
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
                        <Tag v-if="isFinished" severity="danger">Checkmate</Tag>
                    </div>
                </div>
                <div class="grid place-items-center p-6 perspective-[1100px]" aria-hidden="true">
                    <div class="hero-tilt w-[min(21rem,72%)] transform-3d">
                        <div
                            class="hero-board -translate-y-[2%] rotate-x-38 -rotate-z-14 rounded-xl shadow-[0_14px_0_-2px_var(--p-primary-900)]"
                        >
                            <Chessboard
                                class="overflow-hidden rounded-xl"
                                :rows="rows"
                                :columns="columns"
                                :squares="squares"
                                :player-in-front-direction="playerInFrontDirection"
                                :active-move="activeMove"
                                :checked-square="checkedSquare"
                                :is-interactive="false"
                            />
                        </div>
                    </div>
                </div>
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
                <Button severity="secondary" variant="outlined" @click="navigateTo(currentGame.to)">
                    Continue
                    <ArrowRight />
                </Button>
            </template>
        </Card>

        <Message v-if="hasError" severity="error">The online game could not be created. Try again in a moment.</Message>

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
                        :disabled="isLoading"
                        @click="quickStart.start"
                    >
                        Play
                    </Button>
                </template>
            </Card>
        </section>
    </div>
</template>
