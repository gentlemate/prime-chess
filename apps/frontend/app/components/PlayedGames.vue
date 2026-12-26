<script setup lang="ts">
import { getSpeedCategory, type PlayedGame, type PlayedGamePage } from "@primechess/types";

const props = defineProps<{
    username: string;
}>();

const perPage = 10;
const page = ref<number>(1);

const { data, status, error } = await useApi<PlayedGamePage>(() => `/players/${props.username}/games`, {
    query: { page, perPage },
});

const rows = computed(() =>
    (data.value?.games ?? []).map((game) => ({
        ...game,
        ...getOutcome(game),
        speed: game.timeControl && getSpeedCategory(game.timeControl),
        opponent: game.players[1 - game.playerIndex]!,
        ratingChange: game.players[game.playerIndex]!.ratingChange,
    })),
);

function getOutcome({ end, playerIndex }: PlayedGame) {
    const { severity, reason } = getGameResult(end, playerIndex)!;

    return { severity, reason, outcome: { success: "Won", danger: "Lost", info: "Draw" }[severity] };
}
</script>

<template>
    <Message v-if="error" severity="error">The games could not be loaded. Try again in a moment.</Message>
    <DataTable
        v-else
        :value="rows"
        dataKey="id"
        lazy
        scrollable
        :paginator="(data?.total ?? 0) > perPage"
        :rows="perPage"
        :first="(page - 1) * perPage"
        :totalRecords="data?.total ?? 0"
        :loading="status === 'pending'"
        @page="page = $event.page + 1"
    >
        <template #empty>No finished games yet.</template>
        <Column header="Opponent">
            <template #body="{ data: game }">
                <NuxtLink
                    v-if="game.opponent.username"
                    :to="`/profile/${game.opponent.username}`"
                    class="hover:text-primary-300 font-medium text-white"
                    >{{ game.opponent.username }}</NuxtLink
                >
                <span v-else class="text-surface-300">Guest</span>
                <span v-if="game.opponent.rating !== null" class="text-surface-400 ml-2 tabular-nums">{{
                    game.opponent.rating
                }}</span>
            </template>
        </Column>
        <Column header="Result">
            <template #body="{ data: game }">
                <Tag :severity="game.severity" v-tooltip.top="game.reason">{{ game.outcome }}</Tag>
            </template>
        </Column>
        <Column header="Game">
            <template #body="{ data: game }">
                <span class="block whitespace-nowrap">
                    {{ formatTimeControl(game.timeControl) }}
                    <span v-if="game.speed" :class="['text-xs', getSpeedColor(game.speed)]">{{
                        getSpeedName(game.speed)
                    }}</span>
                </span>
                <span class="text-surface-400 block text-xs whitespace-nowrap">{{ getVariantName(game.variant) }}</span>
            </template>
        </Column>
        <Column field="moveCount" header="Moves" />
        <Column header="Rating">
            <template #body="{ data: game }">
                <Tag
                    v-if="game.ratingChange !== null"
                    :severity="game.ratingChange > 0 ? 'success' : game.ratingChange < 0 ? 'danger' : 'secondary'"
                    >{{ formatRatingChange(game.ratingChange) }}</Tag
                >
                <span v-else class="text-surface-500">-</span>
            </template>
        </Column>
        <Column header="Date">
            <template #body="{ data: game }">
                <NuxtTime
                    class="text-surface-300 whitespace-nowrap"
                    :datetime="game.endedAt"
                    locale="en-US"
                    month="short"
                    day="numeric"
                    year="numeric"
                />
            </template>
        </Column>
        <Column>
            <template #header><span class="sr-only">Review</span></template>
            <template #body="{ data: game }">
                <Button size="small" severity="secondary" variant="outlined" @click="navigateTo(`/games/${game.id}`)">
                    Review
                </Button>
            </template>
        </Column>
    </DataTable>
</template>
