<script setup lang="ts">
defineProps<{
    count: number;
    period: StatisticPeriod;
}>();
</script>

<template>
    <p class="flex flex-wrap items-baseline gap-x-3">
        <span class="text-4xl font-bold tracking-tighter text-white tabular-nums">{{ count }}</span>
        <span class="text-surface-400 text-base font-normal">
            {{ count === 1 ? "game" : "games" }} played {{ period.days === null ? "in total" : period.text }}
        </span>
    </p>
</template>
