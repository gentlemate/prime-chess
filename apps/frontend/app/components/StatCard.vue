<script setup lang="ts">
import { gsap } from "gsap";

const props = withDefaults(
    defineProps<{
        label: string;
        value: number | null;
        from?: number;
        unit?: string;
    }>(),
    { from: 0, unit: "" },
);

const isHydrating: boolean = useNuxtApp().isHydrating ?? false;
const cardEl = ref<HTMLElement | null>(null);
const progress = ref<number>(1);
let count: (() => void) | null = null;

const shownValue = computed<string>(() => {
    if (props.value === null) return "-";

    return `${Math.round(props.from + (props.value - props.from) * progress.value)}${props.unit}`;
});

useAnimations(cardEl, () => {
    count = () => {
        gsap.fromTo(progress, { value: 0 }, { value: 1, duration: 1, ease: "power2.out", overwrite: true });
    };
    if (!isHydrating) count();

    return () => {
        count = null;
        progress.value = 1;
    };
});

watch(
    () => props.value,
    () => count?.(),
);
</script>

<template>
    <div ref="cardEl">
        <Card class="border-surface-800 h-full border">
            <template #content>
                <div class="flex min-h-7 items-center justify-between gap-3">
                    <h2 class="text-lg font-semibold text-white">{{ label }}</h2>
                    <slot name="badge" />
                </div>
                <p class="mt-1 text-4xl font-bold tracking-tighter text-white tabular-nums">{{ shownValue }}</p>
                <p class="text-surface-400 mt-1 text-sm"><slot /></p>
            </template>
        </Card>
    </div>
</template>
