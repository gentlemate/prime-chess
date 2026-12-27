<script setup lang="ts">
import type { RatedGame, SpeedCategory } from "@primechess/types";

const props = defineProps<{
    category: SpeedCategory;
    rating: number;
    games: RatedGame[];
    periodStart: number;
    loadedAt: number;
    period: StatisticPeriod;
}>();

const maxPointCount = 120;

const bestGame = computed(() =>
    props.games.reduce<RatedGame | null>((best, game) => (!best || game.rating > best.rating ? game : best), null),
);
const periodGames = computed(() => props.games.filter(({ endedAt }) => Date.parse(endedAt) >= props.periodStart));
const wonCount = computed<number>(() => props.games.filter(({ result }) => result === "won").length);
const change = computed<number>(() => {
    const first = periodGames.value[0];

    return first ? periodGames.value.at(-1)!.rating - (first.rating - first.ratingChange) : 0;
});

const points = computed(() => {
    const games = periodGames.value;
    const shownGames =
        games.length <= maxPointCount
            ? games
            : games.filter(
                  (game, index) =>
                      game === bestGame.value || game.endedAt.slice(0, 10) !== games[index + 1]?.endedAt.slice(0, 10),
              );
    const shownPoints = shownGames.map((game) => ({
        value: game.rating,
        time: Date.parse(game.endedAt),
        isBest: game === bestGame.value,
    }));
    const first = games[0];

    return first && games.length < props.games.length
        ? [{ value: first.rating - first.ratingChange, time: props.periodStart, isBest: false }, ...shownPoints]
        : shownPoints;
});
</script>

<template>
    <div class="grid grid-cols-[minmax(0,1fr)] gap-5">
        <div class="grid grid-cols-2 gap-5 xl:grid-cols-4">
            <StatCard label="Rating" :value="rating" :from="rating - change">
                <template v-if="periodGames.length > 0" #badge>
                    <Tag :severity="change > 0 ? 'success' : change < 0 ? 'danger' : 'secondary'">
                        {{ formatRatingChange(change) }}
                    </Tag>
                </template>
                <template v-if="games.length === 0">No rated games yet</template>
                <template v-else>{{ periodGames.length > 0 ? "Change" : "No change" }} {{ period.text }}</template>
            </StatCard>
            <StatCard label="Best rating" :value="bestGame?.rating ?? null" :from="rating">
                <template v-if="bestGame">
                    Reached on
                    <NuxtTime :datetime="bestGame.endedAt" locale="en-US" month="short" day="numeric" year="numeric" />
                </template>
                <template v-else>No rated games yet</template>
            </StatCard>
            <StatCard label="Games played" :value="games.length">
                <template v-if="games[0]">
                    Since
                    <NuxtTime :datetime="games[0].endedAt" locale="en-US" month="short" day="numeric" year="numeric" />
                </template>
                <template v-else>No rated games yet</template>
            </StatCard>
            <StatCard
                label="Win rate"
                :value="games.length > 0 ? Math.round((wonCount / games.length) * 100) : null"
                unit="%"
            >
                <template v-if="games.length > 0">
                    {{ wonCount }} {{ wonCount === 1 ? "win" : "wins" }} in total
                </template>
                <template v-else>No rated games yet</template>
            </StatCard>
        </div>
        <Card class="border-surface-800 border">
            <template #title>
                <h2 class="mb-4">{{ getSpeedName(category) }} rating</h2>
            </template>
            <template #content>
                <RatingChart
                    v-if="points.length > 0"
                    :points="points"
                    :end="loadedAt"
                    :class="getSpeedColor(category)"
                    :label="`${getSpeedName(category)} rating ${period.text}, now ${rating}, best ${bestGame?.rating}`"
                />
                <p v-else class="text-surface-400 grid min-h-64 place-items-center text-center">
                    No rated {{ category }} games {{ games.length === 0 ? "yet" : period.text }}
                </p>
            </template>
        </Card>
    </div>
</template>
