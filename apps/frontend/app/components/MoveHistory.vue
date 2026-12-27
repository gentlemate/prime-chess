<script setup lang="ts">
import type { GradedMove, MoveQuality } from "~/types/GameAnalysis";

const props = withDefaults(
    defineProps<{
        algebraicMoves: string[];
        activeHalfmoveIndex: number;
        playerCount?: number;
        grades?: GradedMove[];
    }>(),
    {
        playerCount: 2,
        grades: () => [],
    },
);

const emit = defineEmits<{
    (e: "goToMove", index: number): void;
}>();

const listEl = ref<HTMLElement | null>(null);

const getMark = (quality?: MoveQuality) => (quality && moveQualities[quality].symbol ? moveQualities[quality] : null);

const fullmoves = computed(() => {
    const moves: { index: number; algebraic: string; mark: (typeof moveQualities)[MoveQuality] | null }[][] = [];

    for (let i = 0; i < props.algebraicMoves.length; i += props.playerCount) {
        moves.push(
            props.algebraicMoves.slice(i, i + props.playerCount).map((algebraic, offset) => ({
                index: i + offset + 1,
                algebraic,
                mark: getMark(props.grades[i + offset]?.quality),
            })),
        );
    }

    return moves;
});

const showActiveMove = (): void => {
    const list = listEl.value;
    if (!list) return;

    const row = list.querySelector("[aria-current]")?.closest("li");
    if (!row) {
        list.scrollTop = 0;
        return;
    }

    const rowTop: number = row.offsetTop - list.offsetTop;
    const rowBottom: number = rowTop + row.offsetHeight;

    if (rowTop < list.scrollTop) {
        list.scrollTop = rowTop;
    } else if (rowBottom > list.scrollTop + list.clientHeight) {
        list.scrollTop = rowBottom - list.clientHeight;
    }
};

watch(() => props.activeHalfmoveIndex, showActiveMove, { flush: "post" });

onMounted(showActiveMove);
</script>

<template>
    <ol ref="listEl" class="flex flex-col gap-1 overflow-y-auto p-1">
        <li
            v-for="(fullmove, fullmoveIndex) in fullmoves"
            :key="fullmoveIndex"
            class="grid items-center gap-1"
            :style="{ gridTemplateColumns: `2.25rem repeat(${playerCount}, minmax(0, 1fr))` }"
        >
            <span class="text-surface-400 text-xs">{{ fullmoveIndex + 1 }}</span>
            <button
                v-for="halfmove in fullmove"
                :key="halfmove.index"
                type="button"
                class="text-surface-200 hover:bg-surface-800 focus-visible:outline-primary-400 aria-[current=step]:bg-primary-500/15 aria-[current=step]:text-primary-300 flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1 text-left focus-visible:outline-2 aria-[current=step]:font-bold"
                :aria-current="halfmove.index === activeHalfmoveIndex ? 'step' : undefined"
                @click="emit('goToMove', halfmove.index)"
            >
                {{ halfmove.algebraic }}
                <Tag
                    v-if="halfmove.mark"
                    :severity="halfmove.mark.severity"
                    :aria-label="halfmove.mark.label"
                    class="py-0!"
                    :class="halfmove.mark.badge"
                >
                    {{ halfmove.mark.symbol }}
                </Tag>
            </button>
        </li>
    </ol>
</template>
