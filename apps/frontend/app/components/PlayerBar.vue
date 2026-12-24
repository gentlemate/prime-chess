<script setup lang="ts">
defineProps<{
    color: string;
    isYou: boolean;
}>();
</script>

<template>
    <div class="flex min-h-12 items-center gap-3 px-1">
        <span class="bg-surface-600 grid size-10 shrink-0 place-items-center rounded-full p-1">
            <img :src="getPieceImage(color, 'k')" alt="" />
        </span>
        <span class="font-semibold text-white">{{ color === "w" ? "White" : "Black" }}</span>
        <Tag v-if="isYou" severity="info">You</Tag>
    </div>
</template>
