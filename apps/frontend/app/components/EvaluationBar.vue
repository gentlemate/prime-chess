<script setup lang="ts">
import type { Evaluation } from "~/types/GameAnalysis";

const props = defineProps<{
    evaluation: Evaluation;
    isWhiteInFront: boolean;
}>();

const label = computed<string>(() => getScoreLabel(props.evaluation));
const whiteShare = computed<number>(() => {
    if (props.evaluation.mate !== null) return props.evaluation.whiteChance > 50 ? 100 : 0;

    return props.evaluation.whiteChance;
});
const isLabelAtBottom = computed<boolean>(() => props.evaluation.whiteChance >= 50 === props.isWhiteInFront);
</script>

<template>
    <div
        class="bg-surface-800 relative w-8 shrink-0 overflow-hidden rounded-lg"
        role="img"
        :aria-label="`Evaluation: ${label}`"
    >
        <span
            class="bg-surface-100 absolute inset-x-0 transition-[height] duration-500 motion-reduce:transition-none"
            :class="isWhiteInFront ? 'bottom-0' : 'top-0'"
            :style="{ height: `${whiteShare}%` }"
        ></span>
        <span
            class="absolute inset-x-0 text-center text-[0.6875rem] font-bold tabular-nums"
            :class="[isLabelAtBottom ? 'bottom-1.5' : 'top-1.5', whiteShare >= 50 ? 'text-surface-900' : 'text-white']"
            aria-hidden="true"
            >{{ label }}</span
        >
    </div>
</template>
