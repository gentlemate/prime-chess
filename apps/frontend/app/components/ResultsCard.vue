<script setup lang="ts">
import type { Profile } from "@primechess/types";

const props = defineProps<{
    results: Profile["results"];
}>();

const gameCount = computed<number>(() => props.results.won + props.results.drawn + props.results.lost);
const shares = computed(() => {
    const toShare = (label: string, count: number, color: string) => ({
        label,
        color,
        value: gameCount.value === 0 ? 0 : Math.round((count / gameCount.value) * 100),
    });

    return [
        toShare("Won", props.results.won, "var(--p-primary-500)"),
        toShare("Drawn", props.results.drawn, "var(--p-sky-600)"),
        toShare("Lost", props.results.lost, "var(--p-red-500)"),
    ];
});
</script>

<template>
    <Card class="border-surface-800 border">
        <template #title>
            <h2>{{ gameCount === 100 ? "Last 100 games" : "Results" }}</h2>
        </template>
        <template #content>
            <template v-if="gameCount > 0">
                <p class="mb-3 text-4xl font-bold tracking-tighter text-white">
                    {{ results.won }}
                    <span class="text-surface-400 text-base font-normal tracking-normal">
                        {{ results.won === 1 ? "win" : "wins" }} in {{ gameCount }}
                        {{ gameCount === 1 ? "game" : "games" }}
                    </span>
                </p>
                <MeterGroup :value="shares" />
            </template>
            <p v-else class="text-surface-400 text-sm">No finished games yet.</p>
        </template>
    </Card>
</template>
