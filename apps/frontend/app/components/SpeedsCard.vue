<script setup lang="ts">
import { speedCategories, type SpeedCategory } from "@primechess/types";

const props = defineProps<{
    category: SpeedCategory;
    counts: Record<SpeedCategory, number>;
    period: StatisticPeriod;
}>();

const colors: Record<SpeedCategory, string> = {
    bullet: "var(--p-orange-400)",
    blitz: "var(--p-primary-400)",
    rapid: "var(--p-sky-400)",
    classical: "var(--p-pink-400)",
};

const parts = computed(() =>
    speedCategories.map((category) => ({
        label: getSpeedName(category),
        count: props.counts[category],
        color: colors[category],
    })),
);
const gameCount = computed<number>(() => parts.value.reduce((sum, { count }) => sum + count, 0));
</script>

<template>
    <Card class="border-surface-800 border">
        <template #title><h2 class="mb-2 flex min-h-8 items-center">Games by speed</h2></template>
        <template #content>
            <GameCount :count="gameCount" :period="period" />
            <ShareChart
                class="mt-4"
                title="Games by speed"
                :parts="parts"
                :main-index="speedCategories.indexOf(category)"
                :caption="getSpeedName(category)"
            />
        </template>
    </Card>
</template>
