<script setup lang="ts">
import MicrochipAi from "@primeicons/vue/microchip-ai";
import type { UnwrapNestedRefs } from "vue";
import type { Opening } from "@primechess/chess-lib/openings";
import type { ChessGame } from "~/types/ChessGame";
import type { MoveQuality } from "~/types/GameAnalysis";

const props = defineProps<{
    game: ChessGame;
    analysis: UnwrapNestedRefs<ReturnType<typeof useGameAnalysis>>;
    playerNames: string[];
    opening: Opening | null;
    variation: UnwrapNestedRefs<ReturnType<typeof useVariation>>;
}>();

const accuracyColors = [
    { minimum: 95, color: "var(--p-violet-400)" },
    { minimum: 90, color: "var(--p-sky-400)" },
    { minimum: 75, color: "var(--p-primary-400)" },
    { minimum: 60, color: "var(--p-yellow-400)" },
    { minimum: 50, color: "var(--p-orange-400)" },
    { minimum: 0, color: "var(--p-red-400)" },
];

const progress = computed<number>(() =>
    Math.round((props.analysis.analyzedCount / props.analysis.positionCount) * 100),
);

const players = computed(() =>
    (props.analysis.result?.accuracies ?? []).map((accuracy, index) => ({
        name: props.playerNames[index]!,
        accuracy,
        color: accuracyColors.find(({ minimum }) => accuracy >= minimum)!.color,
    })),
);

const qualityCounts = computed(() => {
    const moves = props.analysis.result?.moves ?? [];
    const countMoves = (quality: MoveQuality, playerIndex: number): number =>
        moves.filter((move, index) => move.quality === quality && index % 2 === playerIndex).length;

    return (Object.keys(moveQualities) as MoveQuality[]).map((quality) => ({
        ...moveQualities[quality],
        counts: [countMoves(quality, 0), countMoves(quality, 1)],
    }));
});

const activeMove = computed(() => {
    const { result, activePosition, isFischerRandom } = props.analysis;
    const index: number = props.game.activeHalfmoveIndex;
    if (!result || !activePosition) return null;

    const grade = result.moves[index - 1];
    const previousPosition = result.positions[index - 1];
    const isBest: boolean = !grade || ["brilliant", "great", "best"].includes(grade.quality);

    return {
        label: index === 0 ? "Start" : getMoveLabel(props.game.algebraicMoves[index - 1]!, index),
        score: getScoreLabel(activePosition),
        quality: grade ? moveQualities[grade.quality] : null,
        betterMove:
            isBest || !previousPosition
                ? null
                : getAlgebraicLine(
                      previousPosition.fen,
                      previousPosition.lines[0]?.moves.slice(0, 1) ?? [],
                      isFischerRandom,
                  )[0],
    };
});
</script>

<template>
    <div class="-ml-1.5 flex min-h-0 flex-1 flex-col gap-5 px-1.5 lg:overflow-x-hidden lg:overflow-y-auto">
        <div class="grid gap-2">
            <div v-if="analysis.isAnalyzing" class="grid gap-3" aria-live="polite">
                <p class="text-surface-300 text-sm">
                    Analyzing position {{ Math.min(analysis.analyzedCount + 1, analysis.positionCount) }} of
                    {{ analysis.positionCount }}
                </p>
                <ProgressBar :value="progress" :showValue="false" class="h-2!" aria-label="Analysis progress" />
                <Button severity="secondary" variant="outlined" class="justify-self-start" @click="analysis.cancel">
                    Cancel
                </Button>
            </div>

            <div v-else-if="!activeMove" class="grid gap-3">
                <Message v-if="analysis.hasError" severity="error">The analysis failed. Try again in a moment.</Message>
                <p class="text-surface-300 text-sm">
                    Find the best moves and the mistakes of this game. Stockfish runs in your browser. A long game can
                    take more than a minute.
                </p>
                <Button class="justify-self-start font-semibold!" @click="analysis.analyze">
                    <MicrochipAi />
                    Analyze the game
                </Button>
            </div>

            <section v-else class="grid gap-2" aria-label="Active move">
                <GameOpening v-if="opening" :opening="opening" />
                <div class="flex flex-wrap items-center gap-2">
                    <h3 class="text-xl font-bold text-white">{{ activeMove.label }}</h3>
                    <Tag
                        v-if="activeMove.quality"
                        :severity="activeMove.quality.severity"
                        :class="activeMove.quality.badge"
                    >
                        {{ activeMove.quality.label }}
                    </Tag>
                    <span class="ml-auto text-xl font-bold text-white tabular-nums">{{ activeMove.score }}</span>
                </div>
                <p v-if="activeMove.betterMove" class="text-surface-300 text-sm">
                    <strong class="text-white">{{ activeMove.betterMove }}</strong> was better
                </p>
            </section>

            <VariationMoves
                v-if="variation.algebraicMoves.length > 0"
                :algebraic-moves="variation.algebraicMoves"
                :first-halfmove-index="game.activeHalfmoveIndex + 1"
                :active-move-count="variation.lineMove ? null : variation.moveCount"
                @show-move="variation.showMove"
                @close="variation.close"
            />
        </div>

        <template v-if="activeMove && !analysis.isAnalyzing">
            <EngineLines
                :position="variation.position"
                :is-fischer-random="analysis.isFischerRandom"
                :active-move="variation.lineMove"
                :has-error="variation.hasError"
                @show-move="variation.showLineMove"
                @close="variation.showMove(variation.moveCount)"
                @retry="variation.analyzePosition"
            />

            <EvaluationChart
                :analysis="analysis.result!"
                :algebraic-moves="game.algebraicMoves"
                :active-halfmove-index="game.activeHalfmoveIndex"
                @go-to-move="variation.goToMove"
            />

            <section class="grid gap-4" aria-label="Accuracy">
                <div class="grid grid-cols-2 gap-2">
                    <div v-for="(player, index) in players" :key="index" class="grid justify-items-center gap-1">
                        <Knob
                            :modelValue="player.accuracy"
                            readonly
                            :size="96"
                            :strokeWidth="9"
                            valueTemplate="{value}%"
                            :valueColor="player.color"
                            rangeColor="var(--p-surface-800)"
                            textColor="var(--p-surface-0)"
                            :aria-label="`${index === 0 ? 'White' : 'Black'} accuracy`"
                        />
                        <span class="max-w-full truncate text-sm font-semibold text-white">{{ player.name }}</span>
                        <span class="text-surface-400 text-xs">{{ index === 0 ? "White" : "Black" }} accuracy</span>
                    </div>
                </div>
                <ul class="grid gap-1.5">
                    <li
                        v-for="quality in qualityCounts"
                        :key="quality.label"
                        class="grid grid-cols-[1fr_7rem_1fr] items-center text-center text-sm font-semibold text-white tabular-nums"
                    >
                        <span>{{ quality.counts[0] }}</span>
                        <Tag :severity="quality.severity" :class="quality.badge">{{ quality.label }}</Tag>
                        <span>{{ quality.counts[1] }}</span>
                    </li>
                </ul>
            </section>
        </template>
    </div>
</template>
