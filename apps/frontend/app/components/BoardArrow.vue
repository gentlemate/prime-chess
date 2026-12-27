<script setup lang="ts">
const props = defineProps<{
    from: string;
    to: string;
    rows: string[];
    columns: string[];
}>();

const headLength = 0.4;
const headWidth = 0.5;
const shaftWidth = 0.16;
const startOffset = 0.3;

const getCenter = (square: string): { x: number; y: number } => ({
    x: props.columns.indexOf(square[0]!) + 0.5,
    y: props.rows.indexOf(square.slice(1)) + 0.5,
});

const arrow = computed(() => {
    const start = getCenter(props.from);
    const end = getCenter(props.to);
    const angle: number = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;
    const length: number = Math.hypot(end.x - start.x, end.y - start.y);
    const neck: number = length - headLength;

    return {
        transform: `translate(${start.x} ${start.y}) rotate(${angle})`,
        points: [
            [startOffset, -shaftWidth / 2],
            [neck, -shaftWidth / 2],
            [neck, -headWidth / 2],
            [length, 0],
            [neck, headWidth / 2],
            [neck, shaftWidth / 2],
            [startOffset, shaftWidth / 2],
        ].join(" "),
    };
});
</script>

<template>
    <svg
        :viewBox="`0 0 ${columns.length} ${rows.length}`"
        class="fill-primary-600/80 pointer-events-none absolute inset-0 z-10 size-full"
        aria-hidden="true"
    >
        <polygon :points="arrow.points" :transform="arrow.transform" />
    </svg>
</template>
