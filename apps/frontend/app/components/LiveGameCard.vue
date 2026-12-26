<script setup lang="ts">
import { chessboard, Directions, type Chessboard as Board, type Move } from "@primechess/chess-lib";
import { getSpeedCategory } from "@primechess/types";
import Stopwatch from "@primeicons/vue/stopwatch";
import type { ReceivedLiveGame } from "~/composables/useLiveGames";

const props = defineProps<{
    game: ReceivedLiveGame;
    now: number;
}>();

const board = computed<Board>(() => chessboard.fromFen(props.game.fen));
const activeMove = computed<Move>(() => ({
    fromSquare: props.game.lastMove.from,
    toSquare: props.game.lastMove.to,
    piece: null,
}));

const players = computed(() =>
    props.game.players.map(({ username, rating }, index) => {
        const { clock, receivedAt } = props.game;
        const isActive: boolean = clock?.runningIndex === index;
        const elapsed: number = isActive ? Math.max(0, props.now - receivedAt) : 0;

        return {
            color: index === 0 ? "w" : "b",
            name: username ?? "Guest",
            rating,
            isActive,
            time: clock ? Math.ceil(Math.max(0, clock.times[index]! - elapsed) / 1000) * 1000 : null,
        };
    }),
);
const rows = computed(() => [players.value[1]!, players.value[0]!]);
</script>

<template>
    <NuxtLink
        :to="`/games/${game.id}`"
        :aria-label="`Watch ${players[0]!.name} against ${players[1]!.name}`"
        class="focus-visible:outline-primary-400 group rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2"
    >
        <Card class="border-surface-800 group-hover:border-surface-600 border transition-colors">
            <template #content>
                <div class="grid grid-cols-[minmax(0,1fr)] gap-3">
                    <div
                        v-for="(player, index) in rows"
                        :key="player.color"
                        :class="['flex items-center gap-2', { 'order-last': index === 1 }]"
                    >
                        <span class="bg-surface-600 grid size-6 shrink-0 place-items-center rounded-full p-0.5">
                            <img :src="getPieceImage(player.color, 'k')" alt="" />
                        </span>
                        <span class="truncate font-semibold text-white">{{ player.name }}</span>
                        <span v-if="player.rating !== null" class="text-surface-400 text-sm tabular-nums">
                            {{ player.rating }}
                        </span>
                        <Tag
                            v-if="player.time !== null"
                            severity="success"
                            :class="['ml-auto shrink-0 tabular-nums', { 'opacity-50': !player.isActive }]"
                        >
                            {{ formatDuration(player.time) }}
                        </Tag>
                    </div>
                    <Chessboard
                        class="overflow-hidden rounded-lg"
                        :rows="[...board.ranks].reverse()"
                        :columns="board.files"
                        :squares="board.getSquares()"
                        :player-in-front-direction="Directions.Up"
                        :active-move="activeMove"
                        :is-interactive="false"
                        aria-hidden="true"
                    />
                </div>
                <div class="mt-3 flex flex-wrap gap-2">
                    <Tag severity="secondary">{{ getVariantName(game.variant) }}</Tag>
                    <Tag severity="info">
                        <Stopwatch />
                        {{ formatTimeControl(game.timeControl) }}
                    </Tag>
                    <Tag v-if="game.timeControl" severity="secondary">
                        {{ getSpeedName(getSpeedCategory(game.timeControl)) }}
                    </Tag>
                    <Tag severity="secondary">{{ game.isRated ? "Rated" : "Casual" }}</Tag>
                </div>
            </template>
        </Card>
    </NuxtLink>
</template>
