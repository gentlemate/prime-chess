<script setup lang="ts">
import { getSpeedCategory } from "@primechess/types";
import Stopwatch from "@primeicons/vue/stopwatch";

defineProps<{
    isDisabled: boolean;
}>();

const { account } = useAuth();
const { openGames, joiningId, hasJoinError, join } = useLobby();
</script>

<template>
    <Card class="border-surface-800 border">
        <template #title><h2>Open games</h2></template>
        <template #content>
            <Message v-if="hasJoinError" severity="error" class="mb-3">
                You can't join this game. It has already started, or your rating is outside the range.
            </Message>
            <ul v-if="openGames.length > 0" class="divide-surface-800 max-h-72 divide-y overflow-y-auto">
                <li v-for="game in openGames" :key="game.id" class="flex items-center gap-4 py-3">
                    <div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
                        <p class="flex max-w-full items-baseline gap-2">
                            <span class="truncate font-semibold text-white">{{ game.username ?? "Guest" }}</span>
                            <span v-if="game.rating !== null" class="text-surface-400 tabular-nums">
                                {{ game.rating }}
                            </span>
                            <span :class="['text-sm', getSpeedColor(getSpeedCategory(game.timeControl))]">
                                {{ getSpeedName(getSpeedCategory(game.timeControl)) }}
                            </span>
                        </p>
                        <div class="flex flex-wrap gap-2">
                            <Tag severity="secondary">{{ getVariantName(game.variant) }}</Tag>
                            <Tag severity="info">
                                <Stopwatch />
                                {{ formatTimeControl(game.timeControl) }}
                            </Tag>
                            <Tag severity="secondary">{{ game.isRated ? "Rated" : "Casual" }}</Tag>
                            <Tag v-if="game.ratingRange !== null" severity="secondary">±{{ game.ratingRange }}</Tag>
                        </div>
                    </div>
                    <Button
                        v-if="game.isRated && !account"
                        class="shrink-0"
                        severity="secondary"
                        variant="outlined"
                        @click="navigateTo('/login')"
                    >
                        Log in
                    </Button>
                    <Button
                        v-else
                        class="shrink-0 font-semibold!"
                        :disabled="isDisabled || joiningId !== null"
                        :aria-label="`Join the game of ${game.username ?? 'a guest'}`"
                        @click="join(game.id)"
                    >
                        Join
                    </Button>
                </li>
            </ul>
            <p v-else class="text-surface-400 text-sm">
                Nobody is waiting right now. Choose Anybody, and other players will see your game here.
            </p>
        </template>
    </Card>
</template>
