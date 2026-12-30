<script setup lang="ts">
import ChevronRight from "@primeicons/vue/chevron-right";
import { speedCategories, type RankedPlayer, type SpeedCategory } from "@primechess/types";
import { gsap } from "gsap";

const playerCount = 5;
const displayTime = 5;
const order: SpeedCategory[] = ["blitz", "rapid", "classical", "bullet"];

const { account } = useAuth();
const rankings = speedCategories.map((category) => ({
    category,
    ...useApi<{ players: RankedPlayer[] }>(`/rankings/${category}`, {
        transform: ({ players }) => ({ players: players.slice(0, playerCount) }),
    }),
}));

const cardEl = ref<HTMLElement | null>(null);
const shownCategory = ref<SpeedCategory>("blitz");
const isHeld = ref<boolean>(false);

const filledCategories = computed<SpeedCategory[]>(() =>
    order.filter((type) => rankings.some(({ category, data }) => category === type && data.value?.players.length)),
);
const category = computed<SpeedCategory>(() =>
    filledCategories.value.includes(shownCategory.value) ? shownCategory.value : (filledCategories.value[0] ?? "blitz"),
);
const ranking = computed(() => rankings.find((entry) => entry.category === category.value)!);
const players = computed<RankedPlayer[]>(() => ranking.value.data.value?.players ?? []);

const getEntries = (): HTMLElement[] => gsap.utils.toArray<HTMLElement>(".entry", cardEl.value);

useAnimations(cardEl, () => {
    let animation: gsap.core.Tween | null = null;
    let timer: gsap.core.Tween | null = null;
    let isStopped = false;

    const wait = (): void => {
        timer = gsap.delayedCall(displayTime, hide);
        timer.paused(isHeld.value);
    };

    const hide = (): void => {
        if (filledCategories.value.length < 2) {
            wait();
            return;
        }

        animation = gsap.to(getEntries(), {
            y: -14,
            opacity: 0,
            duration: 0.25,
            ease: "power2.in",
            stagger: 0.05,
            onComplete: show,
        });
    };

    const show = async (): Promise<void> => {
        const index: number = filledCategories.value.indexOf(category.value);
        shownCategory.value = filledCategories.value[(index + 1) % filledCategories.value.length]!;
        await nextTick();
        if (isStopped) return;

        animation = gsap.fromTo(
            getEntries(),
            { y: 14, opacity: 0 },
            {
                y: 0,
                opacity: 1,
                duration: 0.35,
                ease: "power2.out",
                stagger: 0.05,
                clearProps: "transform,opacity",
                onComplete: wait,
            },
        );
    };

    const stopWatching = watch(isHeld, (isPaused) => timer?.paused(isPaused));
    wait();

    return () => {
        isStopped = true;
        stopWatching();
        timer?.kill();
        animation?.kill();
        gsap.set(getEntries(), { clearProps: "transform,opacity" });
    };
});
</script>

<template>
    <div
        ref="cardEl"
        @pointerenter="isHeld = true"
        @pointerleave="isHeld = false"
        @focusin="isHeld = true"
        @focusout="isHeld = false"
    >
        <Card
            class="border-surface-800 h-full border"
            :pt="{ body: { class: 'flex-1' }, content: { class: 'flex flex-1 flex-col' } }"
        >
            <template #content>
                <div class="mb-2 flex min-h-7 items-center justify-between gap-3">
                    <h2 class="text-xl font-semibold text-white">Top players</h2>
                    <span :class="['entry flex', getSpeedColor(category)]">
                        <Tag class="bg-current/16! text-inherit!">{{ getSpeedName(category) }}</Tag>
                    </span>
                </div>
                <Message v-if="ranking.error.value" severity="error"
                    >The rankings could not be loaded. Try again in a moment.</Message
                >
                <ol v-else class="min-h-65">
                    <li
                        v-for="(player, index) in players"
                        :key="index"
                        class="border-surface-800 h-13 not-first:border-t"
                    >
                        <div class="entry flex h-full items-center gap-3.5">
                            <span class="text-surface-400 w-3.5 tabular-nums">{{ index + 1 }}</span>
                            <NuxtLink
                                :to="`/profile/${player.username}`"
                                class="hover:text-primary-300 truncate font-medium text-white"
                                >{{ player.username }}</NuxtLink
                            >
                            <Tag v-if="player.username === account?.username" severity="info">You</Tag>
                            <span class="ml-auto font-semibold text-white tabular-nums"
                                >{{ player.value }}<span v-if="player.isProvisional" class="text-surface-500">?</span>
                            </span>
                        </div>
                    </li>
                    <li v-if="players.length === 0 && ranking.status.value === 'success'" class="text-surface-400 py-3">
                        No rated games yet. Play against anybody to be the first.
                    </li>
                </ol>
                <NuxtLink
                    :to="{ path: '/rankings', query: { speed: category } }"
                    class="text-primary-400 hover:text-primary-300 mt-auto flex items-center gap-1.5 self-start pt-3 text-sm font-semibold"
                >
                    See the rankings
                    <ChevronRight class="size-3.5!" />
                </NuxtLink>
            </template>
        </Card>
    </div>
</template>
