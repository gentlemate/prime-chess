<script setup lang="ts">
import Eye from "@primeicons/vue/eye";
import Stopwatch from "@primeicons/vue/stopwatch";
import type { ChessGame } from "~/types/ChessGame";

const props = defineProps<{
    game: ChessGame;
    playerIndex?: number;
}>();

const store = useChessStore();
const { clocks, firstMoveTime } = useGameClock(props.game);
useMoveKeys(props.game);

const isReadOnly = computed<boolean>(() => props.game.isReview === true || props.game.isSpectating === true);
const isFirstMove = computed<boolean>(() => props.game.activeHalfmoveIndex === 0);
const isLastMove = computed<boolean>(() => props.game.activeHalfmoveIndex === props.game.algebraicMoves.length);

const result = computed(() => getGameResult(props.game.status, props.playerIndex));
const isAborted = computed<boolean>(() => props.game.status.state === "aborted");
const moveCount = computed<number | null>(() =>
    isAborted.value ? null : Math.ceil(props.game.algebraicMoves.length / 2),
);
const isResultVisible = ref<boolean>(false);
let resultTimeout: ReturnType<typeof setTimeout> | undefined;

const sides = computed(() => {
    const colors: string[] = ["w", "b"];
    const front: number = props.game.playerInFrontIndex;

    return [1 - front, front].map((index) => ({
        color: colors[index]!,
        name: props.game.playerNames?.[index] ?? (index === 0 ? "White" : "Black"),
        rating: props.game.playerRatings?.[index] ?? null,
        time: isReadOnly.value && !props.game.clock ? null : (clocks.value[index]?.time ?? 0),
        severity: clocks.value[index]?.severity ?? "success",
        isActive: !result.value && index === props.game.activePlayerIndex,
        isYou: index === props.playerIndex,
        capturedPieces: props.game.material[colors[index]!]?.capturedPieces ?? [],
        advantage: props.game.material[colors[index]!]?.advantage ?? 0,
    }));
});

const pastMoveLabel = computed<string | null>(() => {
    const halfmoveIndex: number = props.game.activeHalfmoveIndex;
    const algebraic: string | undefined = props.game.algebraicMoves[halfmoveIndex - 1];

    return isLastMove.value || !algebraic ? null : getMoveLabel(algebraic, halfmoveIndex);
});

const activeTab = ref<string>("moves");
const isChatMuted = ref<boolean>(false);
const seenMessageCount = ref<number>(0);
const receivedMessageCount = computed<number>(
    () => props.game.messages?.filter((message) => message.playerIndex !== props.playerIndex).length ?? 0,
);
const unreadCount = computed<number>(() =>
    isChatMuted.value ? 0 : receivedMessageCount.value - seenMessageCount.value,
);

watch([receivedMessageCount, activeTab], ([count, tab]) => {
    if (tab === "chat") seenMessageCount.value = count;
});

const ratingChange = computed<number | null>(() =>
    props.playerIndex === undefined ? null : (props.game.ratingChanges?.[props.playerIndex] ?? null),
);

watch(
    () => props.game.status.state,
    (state) => {
        clearTimeout(resultTimeout);
        isResultVisible.value = false;

        if (state !== "ongoing") {
            resultTimeout = setTimeout(() => {
                isResultVisible.value = true;
            }, 600);
        }
    },
);

watch([() => props.game.status.state, () => store.game], ([state]) => {
    if (!isReadOnly.value) store.setFinished(state !== "ongoing");
});

onBeforeUnmount(() => {
    clearTimeout(resultTimeout);
});
</script>

<template>
    <div class="flex w-full justify-center gap-5 p-4 max-lg:flex-col lg:h-full lg:p-5">
        <div class="flex min-w-0 flex-col justify-center gap-3 lg:w-[calc(100dvh-13.75rem)]">
            <PlayerBar v-bind="sides[0]!" />
            <div class="aspect-square w-full overflow-hidden rounded-xl">
                <Chessboard
                    :rows="game.rows"
                    :columns="game.columns"
                    :squares="game.squares"
                    :player-in-front-direction="game.playerInFrontDirection"
                    :legal-moves="game.legalMoves"
                    :can-move="game.canMove"
                    :premoves="game.canPremove ? game.premoves : undefined"
                    :premove="game.premove"
                    :active-move="game.activeMove"
                    :checked-square="game.checkedSquare"
                    @try-move="game.tryMove"
                    @premove="(from, to) => game.setPremove?.(from, to)"
                    @cancel-premove="game.cancelPremove?.()"
                />
            </div>
            <PlayerBar v-bind="sides[1]!" />
        </div>

        <aside class="flex w-full min-w-0 flex-col gap-3 lg:h-full lg:max-w-110 lg:min-w-80 lg:flex-1">
            <Card class="border-surface-800 border" :pt="{ content: { class: 'flex flex-wrap items-center gap-2' } }">
                <template #content>
                    <Tag v-if="result" :severity="result.severity">{{ isAborted ? "Aborted" : result.title }}</Tag>
                    <Tag severity="secondary">{{ getVariantName(game.variant) }}</Tag>
                    <Tag severity="info">
                        <Stopwatch />
                        {{ formatTimeControl(game.timeControl) }}
                    </Tag>
                    <Tag v-if="game.isRated" severity="secondary">Rated</Tag>
                    <Tag v-if="game.isSpectating" severity="warn">Spectator</Tag>
                    <Tag v-if="game.spectatorCount" severity="secondary">
                        <Eye />
                        {{ game.spectatorCount }} watching
                    </Tag>
                    <Tag v-if="game.isWaiting" severity="warn">
                        <span class="size-2 shrink-0 rounded-full bg-current motion-safe:animate-pulse"></span>
                        Waiting for your opponent
                    </Tag>
                    <Tag
                        v-if="firstMoveTime !== null"
                        :severity="firstMoveTime <= 10000 ? 'danger' : 'warn'"
                        role="timer"
                        class="tabular-nums"
                    >
                        First move: {{ formatDuration(firstMoveTime) }}
                    </Tag>
                    <Tag v-if="game.checkedSquare && isLastMove && !result" severity="danger">Check</Tag>
                    <Tag v-if="pastMoveLabel" severity="warn">{{ pastMoveLabel }}</Tag>
                </template>
            </Card>

            <Card
                class="border-surface-800 min-h-40 border lg:min-h-0 lg:flex-1"
                :pt="{ body: { class: 'min-h-0 flex-1' }, content: { class: 'flex min-h-0 flex-1 flex-col' } }"
            >
                <template v-if="!game.canChat" #title><h2>Moves</h2></template>
                <template #content>
                    <Tabs
                        v-if="game.canChat"
                        v-model:value="activeTab"
                        lazy
                        :show-navigators="false"
                        class="min-h-0 flex-1"
                    >
                        <TabList class="mb-3 shrink-0">
                            <Tab value="moves">Moves</Tab>
                            <Tab value="chat" class="flex items-center gap-2">
                                Chat
                                <Badge v-if="unreadCount > 0" :value="unreadCount" size="small" />
                            </Tab>
                        </TabList>
                        <TabPanels class="flex min-h-0 flex-1 flex-col p-0!">
                            <TabPanel value="moves" class="flex min-h-0 flex-1 flex-col">
                                <GameMoves :game="game" />
                            </TabPanel>
                            <TabPanel value="chat" class="flex min-h-0 flex-1 flex-col">
                                <GameChat
                                    v-model:is-muted="isChatMuted"
                                    :messages="game.messages ?? []"
                                    :player-index="playerIndex"
                                    :send="game.sendMessage!"
                                />
                            </TabPanel>
                        </TabPanels>
                    </Tabs>
                    <GameMoves v-else :game="game" />
                </template>
            </Card>

            <Controls
                :is-first-move="isFirstMove"
                :is-last-move="isLastMove"
                @spin-chessboard="game.spinChessboard"
                @go-to-first-move="game.goToFirstMove"
                @go-to-previous-move="game.goToPreviousMove"
                @go-to-next-move="game.goToNextMove"
                @go-to-last-move="game.goToLastMove"
            />

            <slot name="actions" :is-last-move="isLastMove" />
        </aside>

        <GameResultDialog
            v-if="result"
            v-model:visible="isResultVisible"
            v-bind="result"
            :move-count="moveCount"
            :rating-change="ratingChange"
        >
            <template v-if="$slots.rematch" #actions><slot name="rematch" /></template>
            <template v-if="$slots.newGame" #newGame><slot name="newGame" /></template>
        </GameResultDialog>
    </div>
</template>
