<script setup lang="ts">
import { gsap } from "gsap";

const props = defineProps<{
    title: string;
    parts: { label: string; count: number; color: string }[];
    mainIndex: number;
    caption: string;
}>();

const radius = 42;
const circumference: number = 2 * Math.PI * radius;

const isHydrating: boolean = useNuxtApp().isHydrating ?? false;
const donutEl = ref<HTMLElement | null>(null);
const progress = ref<number>(1);
let grow: (() => void) | null = null;

const total = computed<number>(() => props.parts.reduce((sum, { count }) => sum + count, 0));
const shares = computed<number[]>(() => getShares(props.parts.map(({ count }) => count)));
const description = computed<string>(
    () =>
        `${props.title}: ${props.parts.map(({ label, count }, index) => `${label} ${count} (${shares.value[index]}%)`).join(", ")}`,
);
const arcs = computed(() => {
    const filledParts = props.parts.filter(({ count }) => count > 0);
    const gap: number = filledParts.length > 1 ? 1.6 : 0;
    let start = 0;

    return filledParts.map(({ label, count, color }) => {
        const length: number = (count / total.value) * circumference;
        const arc = {
            label,
            color,
            dash: `${Math.max(0, length * progress.value - gap)} ${circumference}`,
            offset: -(start * progress.value + gap / 2),
        };
        start += length;

        return arc;
    });
});

useAnimations(donutEl, () => {
    grow = () => {
        gsap.fromTo(progress, { value: 0 }, { value: 1, duration: 0.8, ease: "power2.out", overwrite: true });
    };
    if (!isHydrating) grow();

    return () => {
        grow = null;
        progress.value = 1;
    };
});

watch(
    () => props.parts.map(({ count }) => count).join(),
    () => grow?.(),
);
</script>

<template>
    <div class="flex flex-wrap items-center gap-4 sm:gap-x-10">
        <div ref="donutEl" class="relative size-32 shrink-0 sm:size-36" role="img" :aria-label="description">
            <svg viewBox="0 0 100 100" class="size-full -rotate-90" aria-hidden="true">
                <circle cx="50" cy="50" :r="radius" fill="none" stroke-width="10" class="stroke-surface-800" />
                <circle
                    v-for="arc in arcs"
                    :key="arc.label"
                    cx="50"
                    cy="50"
                    :r="radius"
                    fill="none"
                    stroke-width="10"
                    :stroke="arc.color"
                    :stroke-dasharray="arc.dash"
                    :stroke-dashoffset="arc.offset"
                />
            </svg>
            <div class="absolute inset-0 grid place-content-center text-center" aria-hidden="true">
                <strong class="text-2xl leading-tight font-bold tracking-tighter text-white tabular-nums">
                    {{ total > 0 ? `${shares[mainIndex]}%` : "-" }}
                </strong>
                <span class="text-surface-400 text-xs">{{ caption }}</span>
            </div>
        </div>
        <ul class="grid min-w-44 flex-1 gap-3">
            <li
                v-for="(part, index) in parts"
                :key="part.label"
                class="grid max-w-60 grid-cols-[auto_1fr_auto_2.5rem] items-center gap-x-2 sm:gap-x-2.5"
            >
                <span class="size-2 rounded-full" :style="{ background: part.color }"></span>
                <span>{{ part.label }}</span>
                <strong class="text-white tabular-nums">{{ part.count }}</strong>
                <span class="text-surface-400 text-end tabular-nums">{{ shares[index] }}%</span>
            </li>
        </ul>
    </div>
</template>
