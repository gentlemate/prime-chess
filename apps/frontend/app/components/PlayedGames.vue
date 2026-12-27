<script setup lang="ts">
import type { DataTableSortEvent } from "primevue/datatable";
import { getSpeedCategory, type PlayedGame, type PlayedGamePage, type PlayedGameSort } from "@primechess/types";
import Search from "@primeicons/vue/search";

const props = defineProps<{
    username: string;
}>();

const perPage = 10;
const searchDelay = 300;
const page = ref<number>(1);
const search = ref<string>("");
const opponent = ref<string>("");
const sort = ref<PlayedGameSort | null>(null);
const sortOrder = ref<1 | -1>(-1);
let searchTimer: ReturnType<typeof setTimeout> | undefined;

const query = computed(() => ({
    page: page.value,
    perPage,
    opponent: opponent.value || undefined,
    sort: sort.value ?? undefined,
    direction: sort.value ? (sortOrder.value === 1 ? "asc" : "desc") : undefined,
}));

const { data, status, error } = useApi<PlayedGamePage>(() => `/players/${props.username}/games`, { query });

const rows = computed(() =>
    (data.value?.games ?? []).map((game) => ({
        ...game,
        ...getOutcome(game),
        speed: game.timeControl && getSpeedCategory(game.timeControl),
        opponent: game.players[1 - game.playerIndex]!,
        ratingChange: game.players[game.playerIndex]!.ratingChange,
    })),
);

const emptyText = computed<string>(() => {
    if (!data.value) return "Loading the games";
    if (opponent.value) return `No opponent matches “${opponent.value}”`;

    return "No finished games yet";
});

function sortGames({ sortField, sortOrder: order }: DataTableSortEvent): void {
    sort.value = order ? (sortField as PlayedGameSort) : null;
    sortOrder.value = order === 1 ? 1 : -1;
    page.value = 1;
}

watch(search, (text) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        opponent.value = text.trim();
        page.value = 1;
    }, searchDelay);
});

onBeforeUnmount(() => clearTimeout(searchTimer));

function getOutcome({ end, playerIndex }: PlayedGame) {
    const { severity, reason } = getGameResult(end, playerIndex)!;

    return { severity, reason, outcome: { success: "Won", danger: "Lost", info: "Draw" }[severity] };
}
</script>

<template>
    <Message v-if="error" severity="error">The games could not be loaded. Try again in a moment.</Message>
    <template v-else>
        <div class="mb-4 flex flex-wrap items-center justify-between gap-4">
            <h2 class="text-lg font-medium">Past games</h2>
            <IconField class="max-sm:w-full">
                <InputIcon><Search /></InputIcon>
                <InputText
                    v-model="search"
                    placeholder="Opponent"
                    aria-label="Find an opponent"
                    maxlength="50"
                    class="w-full"
                />
            </IconField>
        </div>
        <DataTable
            :value="rows"
            dataKey="id"
            lazy
            scrollable
            :paginator="(data?.total ?? 0) > perPage"
            :rows="perPage"
            :first="(page - 1) * perPage"
            :totalRecords="data?.total ?? 0"
            :loading="status === 'pending'"
            removableSort
            :sortField="sort ?? undefined"
            :sortOrder="sort ? sortOrder : undefined"
            @page="page = $event.page + 1"
            @sort="sortGames"
        >
            <template #empty>{{ emptyText }}</template>
            <Column header="Opponent" sortField="opponent" sortable>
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
            <Column header="Result" sortField="result" sortable>
                <template #body="{ data: game }">
                    <Tag :severity="game.severity" v-tooltip.top="game.reason">{{ game.outcome }}</Tag>
                </template>
            </Column>
            <Column header="Color" sortField="color" sortable>
                <template #body="{ data: game }">{{ game.playerIndex === 0 ? "White" : "Black" }}</template>
            </Column>
            <Column header="Game" sortField="speed" sortable>
                <template #body="{ data: game }">
                    <span class="block whitespace-nowrap">
                        {{ formatTimeControl(game.timeControl) }}
                        <span v-if="game.speed" :class="['text-xs', getSpeedColor(game.speed)]">{{
                            getSpeedName(game.speed)
                        }}</span>
                    </span>
                    <span class="text-surface-400 block text-xs whitespace-nowrap">{{
                        getVariantName(game.variant)
                    }}</span>
                </template>
            </Column>
            <Column field="moveCount" header="Moves" sortField="moves" sortable />
            <Column header="Rating" sortField="rating" sortable>
                <template #body="{ data: game }">
                    <Tag
                        v-if="game.ratingChange !== null"
                        :severity="game.ratingChange > 0 ? 'success' : game.ratingChange < 0 ? 'danger' : 'secondary'"
                        >{{ formatRatingChange(game.ratingChange) }}</Tag
                    >
                    <span v-else class="text-surface-500">-</span>
                </template>
            </Column>
            <Column header="Date" sortField="date" sortable>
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
                    <Button
                        size="small"
                        severity="secondary"
                        variant="outlined"
                        @click="navigateTo(`/games/${game.id}`)"
                    >
                        Review
                    </Button>
                </template>
            </Column>
        </DataTable>
    </template>
</template>
