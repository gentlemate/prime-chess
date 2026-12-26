<script setup lang="ts">
import type { Profile } from "@primechess/types";
import { gsap } from "gsap";

const props = defineProps<{
    results: Profile["results"];
}>();

const isHydrating: boolean = useNuxtApp().isHydrating ?? false;
const cardEl = ref<HTMLElement | null>(null);
const progress = ref<number>(1);

const gameCount = computed<number>(() => props.results.won + props.results.drawn + props.results.lost);
const winRate = computed<number>(() =>
    gameCount.value === 0 ? 0 : Math.round((props.results.won / gameCount.value) * 100),
);
const shownWinRate = computed<number>(() => Math.round(winRate.value * progress.value));

useAnimations(cardEl, () => {
    if (!isHydrating) gsap.from(progress, { value: 0, duration: 1, ease: "power2.out" });
});
</script>

<template>
    <div ref="cardEl">
        <Card
            class="border-surface-800 group-hover:border-primary-500 h-full border transition-colors"
            :pt="{ body: { class: 'flex-1' }, content: { class: 'flex flex-1 items-center justify-center gap-5' } }"
        >
            <template #content>
                <Knob
                    :modelValue="shownWinRate"
                    readonly
                    :size="118"
                    :strokeWidth="9"
                    valueTemplate="{value}%"
                    valueColor="var(--p-primary-400)"
                    rangeColor="var(--p-surface-800)"
                    textColor="var(--p-primary-300)"
                    class="shrink-0"
                    ariaLabel="Win rate"
                />
                <div class="grid justify-items-start">
                    <h2 class="text-lg font-semibold text-white">Win rate</h2>
                    <p class="text-surface-400 mt-1 text-sm">
                        <template v-if="gameCount === 0">No finished games yet</template>
                        <template v-else-if="gameCount === 1">Last game</template>
                        <template v-else>Last {{ gameCount }} games</template>
                    </p>
                    <Tag v-if="gameCount > 0" severity="success" class="mt-3">
                        {{ results.won === 1 ? "1 win" : `${results.won} wins` }}
                    </Tag>
                </div>
            </template>
        </Card>
    </div>
</template>
