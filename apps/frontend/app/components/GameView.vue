<script setup lang="ts">
import Eye from "@primeicons/vue/eye";
import Stopwatch from "@primeicons/vue/stopwatch";
import type { PromotionPiece } from "@primechess/types";
import type { ChessGame } from "~/types/ChessGame";

const props = defineProps<{
    game: ChessGame;
    playerIndex?: number;
}>();

const store = useChessStore();
const { clocks, firstMoveTime } = useGameClock(props.game);
const analysis = reactive(useGameAnalysis(props.game));
const variation = reactive(useVariation(props.game, analysis));
useMoveKeys(variation);
const opening = useOpening(props.game);

const isReadOnly = computed<boolean>(() => props.game.isReview === true || props.game.isSpectating === true);
const isLastMove = computed<boolean>(() => props.game.activeHalfmoveIndex === props.game.algebraicMoves.length);

const result = computed(() => getGameResult(props.game.status, props.playerIndex));
const winner = computed<string | null>(() =>
    "winner" in props.game.status && isLastMove.value && !variation.isActive ? props.game.status.winner : null,
);
const isAborted = computed<boolean>(() => props.game.status.state === "aborted");
const moveCount = computed<number | null>(() =>
    isAborted.value ? null : Math.ceil(props.game.algebraicMoves.length / 2),
);
const isResultVisible = ref<boolean>(false);
let resultTimeout: ReturnType<typeof setTimeout> | undefined;

const sides = computed(() => {
    const colors: string[] = ["w", "b"];
    const front: number = props.game.playerInFrontIndex;
    const material = variation.view?.material ?? props.game.material;

    return [1 - front, front].map((index) => ({
        color: colors[index]!,
        name: props.game.playerNames?.[index] ?? (index === 0 ? "White" : "Black"),
        rating: props.game.playerRatings?.[index] ?? null,
        time: isReadOnly.value && !props.game.clock ? null : (clocks.value[index]?.time ?? 0),
        severity: clocks.value[index]?.severity ?? "success",
        isActive: !result.value && index === props.game.activePlayerIndex,
        isYou: index === props.playerIndex,
        capturedPieces: material[colors[index]!]?.capturedPieces ?? [],
        advantage: material[colors[index]!]?.advantage ?? 0,
    }));
});

const pastMoveLabel = computed<string | null>(() => {
    if (variation.view?.label) return variation.view.label;

    const halfmoveIndex: number = props.game.activeHalfmoveIndex;
    const algebraic: string | undefined = props.game.algebraicMoves[halfmoveIndex - 1];

    return isLastMove.value || !algebraic ? null : getMoveLabel(algebraic, halfmoveIndex);
});

const activeTab = ref<string>("moves");
const hasTabs = computed<boolean>(() => props.game.canChat === true || analysis.canAnalyze);
const playerNames = computed<string[]>(() =>
    ["White", "Black"].map((color, index) =>
        props.game.playerNames ? (props.game.playerNames[index] ?? "Guest") : color,
    ),
);
const suggestedMove = computed<{ from: string; to: string } | null>(() => {
    const move: string | null = variation.suggestedMove;

    return move ? { from: move.slice(0, 2), to: move.slice(2, 4) } : null;
});
const canPlayVariation = computed<boolean>(() => activeTab.value === "analysis" && variation.view !== null);
const isBoardInteractive = computed<boolean>(() => canPlayVariation.value || (!isReadOnly.value && !result.value));

function tryMove(from: string, to: string, promotion?: PromotionPiece): void {
    if (canPlayVariation.value) variation.playMove(from, to, promotion);
    else props.game.tryMove(from, to, promotion);
}

const asideEl = ref<HTMLElement | null>(null);

async function openAnalysis(): Promise<void> {
    isResultVisible.value = false;
    activeTab.value = "analysis";
    analysis.analyze();

    await nextTick();
    asideEl.value?.scrollIntoView();
}

const isChatMuted = ref<boolean>(false);
const seenMessageCount = ref<number>(0);
const receivedMessageCount = computed<number>(
    () => props.game.messages?.filter((message) => message.playerIndex !== props.playerIndex).length ?? 0,
);
const unreadCount = computed<number>(() =>
    isChatMuted.value ? 0 : receivedMessageCount.value - seenMessageCount.value,
);

watch(
    () => analysis.canAnalyze,
    (canAnalyze) => {
        if (!canAnalyze && activeTab.value === "analysis") activeTab.value = "moves";
    },
);

watch([receivedMessageCount, activeTab], ([count, tab]) => {
    if (tab === "chat") seenMessageCount.value = count;
});

watch(activeTab, (tab) => {
    if (tab === "moves") variation.close();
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
            <div class="flex w-full gap-2">
                <EvaluationBar
                    v-if="variation.evaluation"
                    :evaluation="variation.evaluation"
                    :is-white-in-front="game.playerInFrontIndex === 0"
                />
                <div class="aspect-square min-w-0 flex-1 overflow-hidden rounded-xl">
                    <Chessboard
                        :rows="game.rows"
                        :columns="game.columns"
                        :squares="variation.view?.squares ?? game.squares"
                        :player-in-front-direction="game.playerInFrontDirection"
                        :legal-moves="canPlayVariation ? variation.view?.legalMoves : game.legalMoves"
                        :can-move="canPlayVariation || game.canMove"
                        :is-interactive="isBoardInteractive"
                        :premoves="game.canPremove ? game.premoves : undefined"
                        :premove="game.premove"
                        :active-move="variation.view ? variation.view.activeMove : game.activeMove"
                        :checked-square="variation.view ? variation.view.checkedSquare : game.checkedSquare"
                        :winner="winner"
                        :arrow="suggestedMove"
                        @try-move="tryMove"
                        @premove="(from, to) => game.setPremove?.(from, to)"
                        @cancel-premove="game.cancelPremove?.()"
                    />
                </div>
            </div>
            <PlayerBar v-bind="sides[1]!" />
        </div>

        <aside
            ref="asideEl"
            class="flex w-full min-w-0 scroll-mt-20 flex-col gap-3 lg:h-full lg:max-w-110 lg:min-w-80 lg:flex-1"
        >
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
                <template v-if="!hasTabs" #title><h2>Moves</h2></template>
                <template #content>
                    <Tabs v-if="hasTabs" v-model:value="activeTab" lazy :show-navigators="false" class="min-h-0 flex-1">
                        <TabList class="mb-3 shrink-0">
                            <Tab value="moves">Moves</Tab>
                            <Tab v-if="game.canChat" value="chat" class="flex items-center gap-2">
                                Chat
                                <Badge v-if="unreadCount > 0" :value="unreadCount" size="small" />
                            </Tab>
                            <Tab v-if="analysis.canAnalyze" value="analysis">Analysis</Tab>
                        </TabList>
                        <TabPanels class="flex min-h-0 flex-1 flex-col p-0!">
                            <TabPanel value="moves" class="flex min-h-0 flex-1 flex-col">
                                <GameMoves
                                    :game="game"
                                    :opening="opening"
                                    :grades="analysis.result?.moves"
                                    @go-to-move="variation.goToMove"
                                />
                            </TabPanel>
                            <TabPanel v-if="game.canChat" value="chat" class="flex min-h-0 flex-1 flex-col">
                                <GameChat
                                    v-model:is-muted="isChatMuted"
                                    :messages="game.messages ?? []"
                                    :player-index="playerIndex"
                                    :send="game.sendMessage!"
                                />
                            </TabPanel>
                            <TabPanel v-if="analysis.canAnalyze" value="analysis" class="flex min-h-0 flex-1 flex-col">
                                <GameAnalysis
                                    :game="game"
                                    :opening="opening"
                                    :analysis="analysis"
                                    :player-names="playerNames"
                                    :variation="variation"
                                />
                            </TabPanel>
                        </TabPanels>
                    </Tabs>
                    <GameMoves v-else :game="game" :opening="opening" @go-to-move="variation.goToMove" />
                </template>
            </Card>

            <div class="flex flex-col gap-3 max-lg:order-first">
                <Controls
                    :is-first-move="variation.isFirstMove"
                    :is-last-move="variation.isLastMove"
                    @spin-chessboard="game.spinChessboard"
                    @go-to-first-move="variation.goToFirstMove"
                    @go-to-previous-move="variation.goToPreviousMove"
                    @go-to-next-move="variation.goToNextMove"
                    @go-to-last-move="variation.goToLastMove"
                />

                <slot name="actions" :is-last-move="isLastMove && !variation.isActive" />
            </div>
        </aside>

        <GameResultDialog
            v-if="result"
            v-model:visible="isResultVisible"
            v-bind="result"
            :move-count="moveCount"
            :rating-change="ratingChange"
            :can-analyze="analysis.canAnalyze"
            @analyze="openAnalysis"
        >
            <template v-if="$slots.rematch" #actions><slot name="rematch" /></template>
            <template v-if="$slots.newGame" #newGame><slot name="newGame" /></template>
        </GameResultDialog>
    </div>
</template>
