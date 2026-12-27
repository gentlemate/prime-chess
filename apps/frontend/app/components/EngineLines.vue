<script setup lang="ts">
import Times from "@primeicons/vue/times";
import type { AnalyzedPosition } from "~/types/GameAnalysis";

const props = defineProps<{
    position: AnalyzedPosition | null;
    isFischerRandom: boolean;
    activeMove: { lineIndex: number; moveIndex: number } | null;
    hasError: boolean;
}>();

const emit = defineEmits<{
    (e: "showMove", lineIndex: number, moveIndex: number): void;
    (e: "close"): void;
    (e: "retry"): void;
}>();

const lines = computed(() =>
    (props.position?.lines ?? []).map((line) => ({
        score: getScoreLabel(line),
        isWhiteAhead: line.whiteChance >= 50,
        moves: getAlgebraicLine(props.position!.fen, line.moves, props.isFischerRandom),
    })),
);

const isActive = (lineIndex: number, moveIndex: number): boolean =>
    props.activeMove?.lineIndex === lineIndex && props.activeMove.moveIndex === moveIndex;
</script>

<template>
    <section class="grid gap-2" aria-label="Best lines">
        <h4 class="font-semibold text-white">Best lines</h4>
        <div class="min-h-21 text-sm">
            <div v-if="hasError" class="text-surface-300 flex flex-wrap items-center gap-3">
                The analysis failed.
                <Button size="small" severity="secondary" variant="outlined" @click="emit('retry')">Try again</Button>
            </div>
            <p v-else-if="!position" class="text-surface-400" aria-live="polite">Analyzing the position</p>
            <p v-else-if="lines.length === 0" class="text-surface-400">The game ends here.</p>
            <ol v-else class="grid gap-1.5">
                <li v-for="(line, lineIndex) in lines" :key="lineIndex" class="flex items-start gap-2">
                    <span
                        class="w-12 shrink-0 rounded-md py-0.5 text-center font-bold tabular-nums"
                        :class="line.isWhiteAhead ? 'bg-surface-100 text-surface-900' : 'bg-surface-800 text-white'"
                        >{{ line.score }}</span
                    >
                    <span class="flex min-w-0 flex-1 flex-wrap">
                        <LineMove
                            v-for="(move, moveIndex) in line.moves"
                            :key="moveIndex"
                            :is-active="isActive(lineIndex, moveIndex)"
                            @click="emit('showMove', lineIndex, moveIndex)"
                        >
                            {{ move }}
                        </LineMove>
                    </span>
                    <Button
                        v-if="activeMove?.lineIndex === lineIndex"
                        v-tooltip.top="'Close this line'"
                        severity="secondary"
                        variant="text"
                        iconOnly
                        class="size-6! shrink-0"
                        aria-label="Close this line"
                        @click="emit('close')"
                    >
                        <Times />
                    </Button>
                </li>
            </ol>
        </div>
    </section>
</template>
