<script setup lang="ts">
defineProps<{
    color: string;
    name: string;
    rating: number | null;
    time: number | null;
    severity: string;
    isActive: boolean;
    isYou: boolean;
}>();
</script>

<template>
    <div class="flex min-h-12 items-center gap-3 px-1">
        <span class="bg-surface-600 grid size-10 shrink-0 place-items-center rounded-full p-1">
            <img :src="getPieceImage(color, 'k')" alt="" />
        </span>
        <span class="truncate font-semibold text-white">{{ name }}</span>
        <span v-if="rating !== null" class="text-surface-400 tabular-nums">{{ rating }}</span>
        <Tag v-if="isYou" severity="info">You</Tag>
        <Tag
            v-if="time !== null"
            :severity="severity"
            role="timer"
            :class="[
                'ml-auto min-w-25 rounded-[10px]! px-3.5! pt-2! pb-2.25! text-3xl! leading-none! tracking-tight',
                { 'opacity-50': !isActive },
            ]"
        >
            {{ formatDuration(time) }}
        </Tag>
    </div>
</template>
