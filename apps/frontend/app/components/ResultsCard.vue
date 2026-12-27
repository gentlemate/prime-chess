<script setup lang="ts">
import type { RatedGame } from "@primechess/types";

const props = defineProps<{
    title: string;
    games: RatedGame[];
    period: StatisticPeriod;
}>();

const sides = [
    { label: "All", playerIndex: -1 },
    { label: "White", playerIndex: 0 },
    { label: "Black", playerIndex: 1 },
];
const side = ref<number>(-1);

const sideGames = computed(() =>
    props.games.filter(({ playerIndex }) => side.value === -1 || playerIndex === side.value),
);
const parts = computed(() => {
    const count = (result: RatedGame["result"]) => sideGames.value.filter((game) => game.result === result).length;

    return [
        { label: "Won", count: count("won"), color: "var(--p-primary-500)" },
        { label: "Drawn", count: count("drawn"), color: "var(--p-sky-600)" },
        { label: "Lost", count: count("lost"), color: "var(--p-red-500)" },
    ];
});
</script>

<template>
    <Card class="border-surface-800 border" :pt="{ body: { class: 'flex-1' }, content: { class: 'flex-1' } }">
        <template #title>
            <div class="mb-2 flex flex-wrap items-center justify-between gap-3">
                <h2>{{ title }}</h2>
                <SelectButton
                    v-model="side"
                    :options="sides"
                    optionLabel="label"
                    optionValue="playerIndex"
                    :allowEmpty="false"
                    size="small"
                    aria-label="Color played"
                />
            </div>
        </template>
        <template #content>
            <GameCount :count="sideGames.length" :period="period" />
            <ShareChart class="mt-4" :title="title" :parts="parts" :main-index="0" caption="win rate" />
        </template>
    </Card>
</template>
