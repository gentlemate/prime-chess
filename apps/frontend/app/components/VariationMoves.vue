<script setup lang="ts">
import CodeBranch from "@primeicons/vue/code-branch";
import Times from "@primeicons/vue/times";

const props = defineProps<{
    algebraicMoves: string[];
    firstHalfmoveIndex: number;
    activeMoveCount: number | null;
}>();

const emit = defineEmits<{
    (e: "showMove", moveCount: number): void;
    (e: "close"): void;
}>();

const labels = computed<string[]>(() =>
    props.algebraicMoves.map((algebraic, index) => {
        const halfmoveIndex: number = props.firstHalfmoveIndex + index;

        return index === 0 || halfmoveIndex % 2 === 1 ? getMoveLabel(algebraic, halfmoveIndex) : algebraic;
    }),
);
</script>

<template>
    <section class="flex items-start gap-1.5" aria-label="Variation">
        <CodeBranch :size="18" class="text-surface-400 mt-0.75 shrink-0" aria-hidden="true" />
        <div class="flex min-w-0 flex-1 flex-wrap">
            <LineMove
                v-for="(label, index) in labels"
                :key="index"
                :is-active="activeMoveCount === index + 1"
                @click="emit('showMove', index + 1)"
            >
                {{ label }}
            </LineMove>
        </div>
        <Button
            v-tooltip.top="'Back to the game'"
            severity="secondary"
            variant="text"
            iconOnly
            class="size-6! shrink-0"
            aria-label="Back to the game"
            @click="emit('close')"
        >
            <Times />
        </Button>
    </section>
</template>
