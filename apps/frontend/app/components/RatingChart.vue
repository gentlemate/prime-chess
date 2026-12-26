<script setup lang="ts">
import type { RatingPoint } from "@primechess/types";

const props = defineProps<{
    points: RatingPoint[];
    label: string;
}>();

const plotEl = ref<HTMLElement | null>(null);
const activeIndex = ref<number | null>(null);

const range = computed(() => {
    const values: number[] = props.points.map(({ value }) => value);
    const min: number = Math.min(...values);
    const max: number = Math.max(...values);
    const margin: number = Math.max(10, Math.round((max - min) * 0.1));

    return { min: min - margin, max: max + margin };
});

const ticks = computed(() => {
    const { min, max } = range.value;

    return [max, Math.round((min + max) / 2), min].map((value) => ({ value, y: getY(value) }));
});

const marks = computed(() =>
    props.points.map(({ value, endedAt }, index) => ({
        value,
        endedAt,
        x: props.points.length === 1 ? 50 : (index / (props.points.length - 1)) * 100,
        y: getY(value),
    })),
);

const line = computed<string>(() => marks.value.map(({ x, y }) => `${x},${y}`).join(" "));
const area = computed<string>(() => `${marks.value[0]?.x},100 ${line.value} ${marks.value.at(-1)?.x},100`);
const activeMark = computed(() => marks.value[activeIndex.value ?? marks.value.length - 1]);

function getY(value: number): number {
    const { min, max } = range.value;

    return ((max - value) / (max - min)) * 100;
}

function followPointer(event: PointerEvent): void {
    const bounds = plotEl.value?.getBoundingClientRect();
    if (!bounds) return;

    const ratio: number = (event.clientX - bounds.left) / bounds.width;
    activeIndex.value = Math.max(0, Math.min(props.points.length - 1, Math.round(ratio * (props.points.length - 1))));
}

watch(
    () => props.points,
    () => {
        activeIndex.value = null;
    },
);
</script>

<template>
    <div class="grid min-h-60 grid-cols-[2.75rem_minmax(0,1fr)]" role="img" :aria-label="label">
        <div class="relative" aria-hidden="true">
            <span
                v-for="tick in ticks"
                :key="tick.y"
                class="text-surface-400 absolute left-0 -translate-y-1/2 text-xs tabular-nums"
                :style="{ top: `${tick.y}%` }"
                >{{ tick.value }}</span
            >
        </div>
        <div
            ref="plotEl"
            class="relative mr-2 touch-pan-y"
            aria-hidden="true"
            @pointermove="followPointer"
            @pointerleave="activeIndex = null"
        >
            <div
                v-for="tick in ticks"
                :key="tick.y"
                class="border-surface-800 absolute inset-x-0 border-t"
                :style="{ top: `${tick.y}%` }"
            ></div>
            <svg
                v-if="marks.length > 1"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                class="absolute inset-0 size-full overflow-visible"
            >
                <polygon :points="area" class="fill-current opacity-10" />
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
            <template v-if="activeMark">
                <div
                    v-if="activeIndex !== null"
                    class="bg-surface-600 absolute inset-y-0 w-px"
                    :style="{ left: `${activeMark.x}%` }"
                ></div>
                <span
                    class="ring-surface-900 absolute size-2.5 -translate-1/2 rounded-full bg-current ring-2"
                    :style="{ left: `${activeMark.x}%`, top: `${activeMark.y}%` }"
                ></span>
                <div
                    v-if="activeIndex !== null"
                    class="bg-surface-800 border-surface-700 pointer-events-none absolute z-1 rounded-md border px-2.5 py-1.5 text-xs whitespace-nowrap"
                    :class="activeMark.x > 50 ? '-translate-x-[calc(100%+0.75rem)]' : 'translate-x-3'"
                    :style="{ left: `${activeMark.x}%`, top: `${Math.min(70, activeMark.y)}%` }"
                >
                    <strong class="block text-sm text-white tabular-nums">{{ activeMark.value }}</strong>
                    <NuxtTime
                        class="text-surface-300"
                        :datetime="activeMark.endedAt"
                        locale="en-US"
                        month="short"
                        day="numeric"
                        year="numeric"
                    />
                </div>
            </template>
        </div>
    </div>
</template>
