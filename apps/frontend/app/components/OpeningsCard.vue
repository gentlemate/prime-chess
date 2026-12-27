<script setup lang="ts">
import type { RatedGame } from "@primechess/types";

const props = defineProps<{
    title: string;
    games: RatedGame[];
    period: StatisticPeriod;
}>();

const perPage = 8;
const sides = [
    { label: "All", playerIndex: -1 },
    { label: "White", playerIndex: 0 },
    { label: "Black", playerIndex: 1 },
];
const side = ref<number>(-1);

const openings = computed(() => {
    const results = new Map<string, Record<RatedGame["result"], number>>();

    for (const { opening, playerIndex, result } of props.games) {
        if (!opening || (side.value !== -1 && playerIndex !== side.value)) continue;

        const counts = results.get(opening) ?? { won: 0, drawn: 0, lost: 0 };
        counts[result]++;
        results.set(opening, counts);
    }

    return [...results]
        .map(([name, { won, drawn, lost }]) => {
            const gameCount: number = won + drawn + lost;

            return { name, won, drawn, lost, gameCount, winRate: Math.round((won / gameCount) * 100) };
        })
        .sort((first, second) => second.gameCount - first.gameCount || first.name.localeCompare(second.name));
});
</script>

<template>
    <Card class="border-surface-800 border">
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
            <DataTable
                :value="openings"
                dataKey="name"
                scrollable
                :paginator="openings.length > perPage"
                :rows="perPage"
                removableSort
            >
                <template #empty>No openings played {{ period.days === null ? "yet" : period.text }}</template>
                <Column field="name" header="Opening" sortable>
                    <template #body="{ data: opening }">
                        <span class="font-medium text-white">{{ opening.name }}</span>
                    </template>
                </Column>
                <Column field="gameCount" header="Games" sortable />
                <Column field="winRate" header="Win rate" sortable>
                    <template #body="{ data: opening }">
                        <span class="flex items-center gap-3">
                            <span class="w-10 font-semibold text-white tabular-nums">{{ opening.winRate }}%</span>
                            <span
                                class="bg-surface-800 flex h-1.5 w-32 gap-0.5 overflow-hidden rounded-full max-sm:hidden"
                                aria-hidden="true"
                            >
                                <span class="bg-primary-500" :style="{ flexGrow: opening.won }"></span>
                                <span class="bg-sky-600" :style="{ flexGrow: opening.drawn }"></span>
                                <span class="bg-red-500" :style="{ flexGrow: opening.lost }"></span>
                            </span>
                        </span>
                    </template>
                </Column>
                <Column field="won" header="Won" sortable />
                <Column field="drawn" header="Drawn" sortable />
                <Column field="lost" header="Lost" sortable />
            </DataTable>
        </template>
    </Card>
</template>
