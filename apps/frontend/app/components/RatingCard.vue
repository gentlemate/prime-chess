<script setup lang="ts">
import type { SpeedCategory } from "@primechess/types";
import { gsap } from "gsap";

const props = defineProps<{
    category: SpeedCategory;
    value: number;
    isProvisional: boolean;
    history: number[];
}>();

const isHydrating: boolean = useNuxtApp().isHydrating ?? false;
const cardEl = ref<HTMLElement | null>(null);
const progress = ref<number>(1);

const gameCount = computed<number>(() => props.history.length - 1);
const change = computed<number>(() => props.value - props.history[0]!);
const shownValue = computed<number>(() => Math.round(props.value - change.value * (1 - progress.value)));

useAnimations(cardEl, () => {
    if (isHydrating || gameCount.value === 0) return;

    gsap.from(progress, { value: 0, duration: 1, ease: "power2.out" });
    gsap.from(".sparkline", { clipPath: "inset(-10% 100% -10% 0%)", duration: 1, ease: "power2.out" });
});
</script>

<template>
    <div ref="cardEl">
        <Card
            class="border-surface-800 group-hover:border-primary-500 h-full border transition-colors"
            :pt="{ body: { class: 'flex-1' }, content: { class: 'flex flex-1 flex-col' } }"
        >
            <template #content>
                <div class="flex min-h-7 items-center justify-between gap-3">
                    <h2 class="text-lg font-semibold text-white">{{ getSpeedName(category) }}</h2>
                    <Tag
                        v-if="gameCount > 0"
                        v-tooltip.top="`Last ${gameCount === 1 ? 'rated game' : `${gameCount} rated games`}`"
                        :severity="change > 0 ? 'success' : change < 0 ? 'danger' : 'secondary'"
                    >
                        {{ formatRatingChange(change) }}
                    </Tag>
                </div>
                <p class="mt-1 mb-3 text-4xl font-bold tracking-tighter text-white tabular-nums">
                    {{ shownValue }}<span v-if="isProvisional" class="text-surface-500">?</span>
                </p>
                <RatingSparkline
                    v-if="gameCount > 0"
                    :class="['sparkline min-h-16 flex-1 [clip-path:inset(-10%_-5%_-10%_0%)]', getSpeedColor(category)]"
                    :values="history"
                />
                <p v-else class="text-surface-400 mt-auto flex h-16 items-end text-sm">No rated games yet</p>
            </template>
        </Card>
    </div>
</template>
