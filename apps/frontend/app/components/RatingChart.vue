<script setup lang="ts">
import { gsap } from "gsap";

export interface ChartPoint {
    value: number;
    time: number;
    isBest: boolean;
}

const props = defineProps<{
    points: ChartPoint[];
    end: number;
    label: string;
}>();

const steps = [5, 10, 20, 25, 50, 100, 200];
const longPeriod = 300 * 24 * 60 * 60 * 1000;

const isHydrating: boolean = useNuxtApp().isHydrating ?? false;
const chartEl = ref<HTMLElement | null>(null);
const plotEl = ref<HTMLElement | null>(null);
const activeIndex = ref<number | null>(null);
let reveal: (() => void) | null = null;

const start = computed<number>(() => props.points[0]!.time);
const isLong = computed<boolean>(() => props.end - start.value > longPeriod);

const scale = computed(() => {
    const values: number[] = props.points.map(({ value }) => value);
    const lowest: number = Math.min(...values);
    const highest: number = Math.max(...values);
    const margin: number = Math.max(8, (highest - lowest) * 0.08);
    const step: number = steps.find((size) => (highest - lowest + 2 * margin) / size <= 5) ?? 500;

    return {
        min: Math.floor((lowest - margin) / step) * step,
        max: Math.ceil((highest + margin) / step) * step,
        step,
    };
});

const ticks = computed(() => {
    const { min, max, step } = scale.value;

    return Array.from({ length: (max - min) / step + 1 }, (_, index) => {
        const value: number = min + index * step;

        return { value, y: getY(value) };
    });
});

const dates = computed(() =>
    [0, 25, 50, 75, 100].map((x) => ({ x, time: start.value + ((props.end - start.value) * x) / 100 })),
);

const marks = computed(() => props.points.map((point) => ({ ...point, x: getX(point.time), y: getY(point.value) })));
const line = computed<string>(() =>
    [...marks.value.map(({ x, y }) => `${x},${y}`), `100,${marks.value.at(-1)!.y}`].join(" "),
);
const area = computed<string>(() => `${marks.value[0]!.x},100 ${line.value} 100,100`);
const bestMark = computed(() => marks.value.find(({ isBest }) => isBest));
const activeMark = computed(() => (activeIndex.value === null ? undefined : marks.value[activeIndex.value]));

function getX(time: number): number {
    return ((time - start.value) / (props.end - start.value || 1)) * 100;
}

function getY(value: number): number {
    const { min, max } = scale.value;

    return ((max - value) / (max - min)) * 100;
}

function followPointer(event: PointerEvent): void {
    const bounds = plotEl.value?.getBoundingClientRect();
    if (!bounds) return;

    const x: number = ((event.clientX - bounds.left) / bounds.width) * 100;
    activeIndex.value = marks.value.reduce(
        (closest, mark, index) => (Math.abs(mark.x - x) < Math.abs(marks.value[closest]!.x - x) ? index : closest),
        0,
    );
}

useAnimations(chartEl, () => {
    reveal = () => {
        gsap.fromTo(
            chartEl.value!.querySelector("svg"),
            { clipPath: "inset(-10% 100% -10% 0%)" },
            {
                clipPath: "inset(-10% 0% -10% 0%)",
                duration: 0.8,
                ease: "power2.out",
                clearProps: "clipPath",
                overwrite: true,
            },
        );
    };
    if (!isHydrating) reveal();

    return () => {
        reveal = null;
    };
});

watch(
    () => props.points,
    () => {
        activeIndex.value = null;
        reveal?.();
    },
    { flush: "post" },
);
</script>

<template>
    <div ref="chartEl" class="grid grid-cols-[2.75rem_minmax(0,1fr)]" role="img" :aria-label="label">
        <div class="relative h-64 lg:h-72" aria-hidden="true">
            <span
                v-for="tick in ticks"
                :key="tick.value"
                class="text-surface-400 absolute left-0 -translate-y-1/2 text-xs tabular-nums"
                :style="{ top: `${tick.y}%` }"
                >{{ tick.value }}</span
            >
        </div>
        <div
            ref="plotEl"
            class="relative h-64 touch-pan-y lg:h-72"
            aria-hidden="true"
            @pointermove="followPointer"
            @pointerdown="followPointer"
            @pointerleave="activeIndex = null"
        >
            <div
                v-for="tick in ticks"
                :key="tick.value"
                class="border-surface-800 absolute inset-x-0 border-t"
                :style="{ top: `${tick.y}%` }"
            ></div>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="absolute inset-0 size-full overflow-visible">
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
                <div class="bg-surface-600 absolute inset-y-0 w-px" :style="{ left: `${activeMark.x}%` }"></div>
                <span
                    class="ring-surface-900 absolute size-2.5 -translate-1/2 rounded-full bg-current ring-2"
                    :style="{ left: `${activeMark.x}%`, top: `${activeMark.y}%` }"
                ></span>
                <div
                    class="bg-surface-800 border-surface-700 pointer-events-none absolute z-1 rounded-md border px-2.5 py-1.5 text-xs whitespace-nowrap"
                    :class="activeMark.x > 50 ? '-translate-x-[calc(100%+0.75rem)]' : 'translate-x-3'"
                    :style="{ left: `${activeMark.x}%`, top: `${Math.min(75, activeMark.y)}%` }"
                >
                    <strong class="block text-sm text-white tabular-nums">{{ activeMark.value }}</strong>
                    <NuxtTime
                        class="text-surface-300"
                        :datetime="activeMark.time"
                        locale="en-US"
                        month="short"
                        day="numeric"
                        year="numeric"
                    />
                </div>
            </template>
            <template v-else-if="bestMark">
                <span
                    class="ring-surface-900 absolute size-2.5 -translate-1/2 rounded-full bg-white ring-2"
                    :style="{ left: `${bestMark.x}%`, top: `${bestMark.y}%` }"
                ></span>
                <span
                    class="absolute text-xs font-semibold whitespace-nowrap text-white tabular-nums"
                    :class="{
                        '-translate-x-full': bestMark.x > 85,
                        '-translate-x-1/2': bestMark.x >= 10 && bestMark.x <= 85,
                    }"
                    :style="{ left: `${bestMark.x}%`, top: `calc(${bestMark.y}% - 1.75rem)` }"
                    >Best {{ bestMark.value }}</span
                >
            </template>
        </div>
        <div class="text-surface-400 relative col-start-2 mt-2 h-5 text-xs" aria-hidden="true">
            <NuxtTime
                v-for="({ x, time }, index) in dates"
                :key="x"
                :datetime="time"
                locale="en-US"
                month="short"
                :day="isLong ? undefined : 'numeric'"
                :year="isLong ? 'numeric' : undefined"
                class="absolute whitespace-nowrap"
                :class="{
                    'max-sm:hidden': index % 2 === 1,
                    '-translate-x-1/2': x > 0 && x < 100,
                    '-translate-x-full': x === 100,
                }"
                :style="{ left: `${x}%` }"
            />
        </div>
    </div>
</template>
