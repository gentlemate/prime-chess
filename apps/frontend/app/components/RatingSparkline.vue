<script setup lang="ts">
const props = defineProps<{
    values: number[];
}>();

const marks = computed(() => {
    const min: number = Math.min(...props.values);
    const range: number = Math.max(1, Math.max(...props.values) - min);

    return props.values.map((value, index) => ({
        x: (index / Math.max(1, props.values.length - 1)) * 100,
        y: 100 - ((value - min) / range) * 100,
    }));
});

const line = computed<string>(() => marks.value.map(({ x, y }) => `${x},${y}`).join(" "));
const lastMark = computed(() => marks.value.at(-1));
</script>

<template>
    <div class="relative" aria-hidden="true">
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
        <span
            v-if="lastMark"
            class="ring-surface-900 absolute size-2 -translate-1/2 rounded-full bg-current ring-2"
            :style="{ left: `${lastMark.x}%`, top: `${lastMark.y}%` }"
        ></span>
    </div>
</template>
