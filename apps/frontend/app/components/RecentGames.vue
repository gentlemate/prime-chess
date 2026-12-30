<script setup lang="ts">
import ChevronRight from "@primeicons/vue/chevron-right";
import { ChessVariant, getSpeedCategory, type Account, type PlayedGamePage } from "@primechess/types";

const props = defineProps<{
    account: Account;
}>();

const { data, error } = useApi<PlayedGamePage>(`/players/${props.account.username}/games`, {
    query: { page: 1, perPage: 5, variant: ChessVariant.Standard },
});

const games = computed(() =>
    (data.value?.games ?? []).map((game) => ({
        ...game,
        ...getPlayedOutcome(game),
        speed: game.timeControl && getSpeedCategory(game.timeControl),
        opponent: game.players[1 - game.playerIndex]!,
        ratingChange: game.players[game.playerIndex]!.ratingChange,
    })),
);
</script>

<template>
    <Card
        class="border-surface-800 border"
        :pt="{ body: { class: 'flex-1' }, content: { class: 'flex flex-1 flex-col' } }"
    >
        <template #content>
            <h2 class="mb-2 text-xl font-semibold text-white">Recent games</h2>
            <Message v-if="error" severity="error">Your games could not be loaded. Try again in a moment.</Message>
            <ol v-else class="@container min-h-65">
                <li v-for="game in games" :key="game.id" class="border-surface-800 h-13 not-first:border-t">
                    <NuxtLink
                        :to="`/games/${game.id}`"
                        class="group focus-visible:outline-primary-400 flex h-full items-center gap-3 rounded-lg focus-visible:outline-2 sm:gap-4"
                    >
                        <span class="w-13 shrink-0">
                            <Tag :severity="game.severity">{{ game.outcome }}</Tag>
                        </span>
                        <span class="min-w-0 flex-1 truncate">
                            <span class="group-hover:text-primary-300 font-medium text-white">{{
                                game.opponent.username ?? "Guest"
                            }}</span>
                            <span v-if="game.opponent.rating !== null" class="text-surface-400 ml-2 tabular-nums">{{
                                game.opponent.rating
                            }}</span>
                        </span>
                        <span class="hidden w-36 shrink-0 @min-[30rem]:block">
                            {{ formatTimeControl(game.timeControl) }}
                            <span v-if="game.speed" :class="['text-xs', getSpeedColor(game.speed)]">{{
                                getSpeedName(game.speed)
                            }}</span>
                        </span>
                        <span
                            :class="[
                                'w-10 shrink-0 text-right font-semibold tabular-nums',
                                !game.ratingChange
                                    ? 'text-surface-500'
                                    : game.ratingChange > 0
                                      ? 'text-green-400'
                                      : 'text-red-400',
                            ]"
                            >{{ game.ratingChange === null ? "-" : formatRatingChange(game.ratingChange) }}</span
                        >
                        <NuxtTime
                            class="text-surface-400 hidden w-16 shrink-0 text-right whitespace-nowrap @min-[30rem]:block"
                            :datetime="game.endedAt"
                            locale="en-US"
                            month="short"
                            day="numeric"
                        />
                        <ChevronRight class="text-surface-400 size-3.5! shrink-0" />
                    </NuxtLink>
                </li>
                <li v-if="data && games.length === 0" class="text-surface-400 py-3">
                    No finished standard games yet. Pick a speed in Quick play to start one.
                </li>
            </ol>
            <NuxtLink
                :to="{ path: `/profile/${account.username}`, query: { tab: 'games' } }"
                class="text-primary-400 hover:text-primary-300 mt-auto flex items-center gap-1.5 self-start pt-3 text-sm font-semibold"
            >
                See all your games
                <ChevronRight class="size-3.5!" />
            </NuxtLink>
        </template>
    </Card>
</template>
