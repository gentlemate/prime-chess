<script setup lang="ts">
import { gsap } from "gsap";
import type { GameAnalysis } from "~/types/GameAnalysis";

const props = defineProps<{
    analysis: GameAnalysis;
    algebraicMoves: string[];
    activeHalfmoveIndex: number;
}>();

const emit = defineEmits<{
    (e: "goToMove", index: number): void;
}>();

const chartEl = ref<HTMLElement | null>(null);
const hoveredIndex = ref<number | null>(null);

const points = computed(() =>
    props.analysis.positions.map((position, index, { length }) => ({
        x: (index / (length - 1)) * 100,
        y: 100 - (position.mate === null ? position.whiteChance : position.whiteChance > 50 ? 100 : 0),
    })),
);
const line = computed<string>(() => points.value.map(({ x, y }) => `${x},${y}`).join(" "));
const marks = computed(() =>
    props.analysis.moves
        .map(({ quality }, index) => ({
            index,
            quality,
            dot: moveQualities[quality].dot,
            ...points.value[index + 1]!,
        }))
        .filter(({ quality }) => ["brilliant", "great", "mistake", "blunder"].includes(quality)),
);
const activePoint = computed(() => points.value[props.activeHalfmoveIndex]);
const activeDot = computed<string>(() => {
    const quality = props.analysis.moves[props.activeHalfmoveIndex - 1]?.quality;

    return quality ? moveQualities[quality].dot : "bg-current";
});
const hoveredPoint = computed(() => {
    const index: number | null = hoveredIndex.value;
    if (index === null) return null;

    const quality = props.analysis.moves[index - 1]?.quality;

    return {
        ...points.value[index]!,
        title: index === 0 ? "Start" : getMoveLabel(props.algebraicMoves[index - 1]!, index),
        score: getScoreLabel(props.analysis.positions[index]!),
        quality: quality ? moveQualities[quality].label : null,
    };
});

function getIndex(event: MouseEvent): number {
    const { left, width } = chartEl.value!.getBoundingClientRect();
    const share: number = Math.max(0, Math.min(1, (event.clientX - left) / width));

    return Math.round(share * (points.value.length - 1));
}

useAnimations(chartEl, () => {
    gsap.from(chartEl.value!.querySelector("svg"), {
        clipPath: "inset(-10% 100% -10% 0%)",
        duration: 0.8,
        ease: "power2.out",
        clearProps: "clipPath",
    });
});
</script>

<template>
    <div
        ref="chartEl"
        class="text-primary-400 relative h-32 shrink-0 cursor-pointer touch-pan-y"
        role="img"
        aria-label="Evaluation of the game, move by move"
        @pointermove="hoveredIndex = getIndex($event)"
        @pointerleave="hoveredIndex = null"
        @click="emit('goToMove', getIndex($event))"
    >
        <div
            v-for="y in [0, 50, 100]"
            :key="y"
            class="border-surface-800 absolute inset-x-0 border-t"
            :style="{ top: `${y}%` }"
        ></div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="absolute inset-0 size-full overflow-visible">
            <polygon :points="`0,100 ${line} 100,100`" class="fill-current opacity-10" />
            <polyline
                :points="line"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linejoin="round"
                stroke-linecap="round"
                vector-effect="non-scaling-stroke"
            />
        </svg>
        <div
            v-if="activePoint"
            class="bg-surface-600 absolute inset-y-0 w-0.5 -translate-x-1/2"
            :style="{ left: `${activePoint.x}%` }"
        ></div>
        <span
            v-for="mark in marks"
            :key="mark.index"
            class="ring-surface-900 absolute size-2 -translate-1/2 rounded-full ring-2"
            :class="mark.dot"
            :style="{ left: `${mark.x}%`, top: `${mark.y}%` }"
        ></span>
        <span
            v-if="activePoint"
            class="ring-surface-900 absolute size-2.5 -translate-1/2 rounded-full ring-2"
            :class="activeDot"
            :style="{ left: `${activePoint.x}%`, top: `${activePoint.y}%` }"
        ></span>
        <div
            v-if="hoveredPoint"
            class="bg-surface-800 border-surface-700 pointer-events-none absolute top-2 z-1 rounded-md border px-2.5 py-1.5 text-xs whitespace-nowrap"
            :class="hoveredPoint.x > 50 ? '-translate-x-[calc(100%+0.75rem)]' : 'translate-x-3'"
            :style="{ left: `${hoveredPoint.x}%` }"
        >
            <strong class="block text-sm text-white">{{ hoveredPoint.title }}</strong>
            <span class="text-surface-300 tabular-nums"
                >{{ hoveredPoint.score }}<template v-if="hoveredPoint.quality">, {{ hoveredPoint.quality }}</template>
            </span>
        </div>
    </div>
</template>
