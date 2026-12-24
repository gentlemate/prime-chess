<script setup lang="ts">
import type { PromotionPiece } from "@primechess/types";

defineProps<{
    color: string;
    columnIndex: number;
    columnCount: number;
    isAtTop: boolean;
}>();

const emit = defineEmits<{
    (e: "choose", piece: PromotionPiece): void;
    (e: "cancel"): void;
}>();

const pieces: { type: PromotionPiece; name: string }[] = [
    { type: "q", name: "Queen" },
    { type: "r", name: "Rook" },
    { type: "b", name: "Bishop" },
    { type: "n", name: "Knight" },
];

const pickerEl = ref<HTMLElement | null>(null);

onMounted(() => {
    pickerEl.value?.querySelector("button")?.focus();
});
</script>

<template>
    <div class="bg-surface-950/60 absolute inset-0 z-9999" @click.self="emit('cancel')" @keydown.esc="emit('cancel')">
        <div
            ref="pickerEl"
            role="group"
            aria-label="Choose a piece"
            :class="['absolute flex', isAtTop ? 'top-0 flex-col' : 'bottom-0 flex-col-reverse']"
            :style="{ left: `${(columnIndex * 100) / columnCount}%`, width: `${100 / columnCount}%` }"
        >
            <button
                v-for="piece in pieces"
                :key="piece.type"
                type="button"
                class="bg-surface-200 hover:bg-primary-300 focus-visible:bg-primary-300 aspect-square w-full cursor-pointer p-1 outline-none"
                :aria-label="piece.name"
                @click="emit('choose', piece.type)"
            >
                <img :src="getPieceImage(color, piece.type)" alt="" class="size-full" draggable="false" />
            </button>
        </div>
    </div>
</template>
