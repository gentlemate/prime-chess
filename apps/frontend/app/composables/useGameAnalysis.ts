import type { HistoryEntry } from "@primechess/chess-lib";
import { ChessVariant } from "@primechess/types";
import { StockfishService } from "~/services/StockfishService";
import type { ChessGame } from "~/types/ChessGame";
import type { EngineLine, EngineScore } from "~/types/Engine";
import type { AnalyzedLine, AnalyzedPosition, GameAnalysis } from "~/types/GameAnalysis";

const searchDepth = 14;
const maxSearchTime = 1000;
const lineCount = 3;
const lineLength = 6;

export function useGameAnalysis(game: ChessGame) {
    const analyses = useState<Record<string, GameAnalysis>>("game-analyses", () => ({}));
    const isAnalyzing = ref<boolean>(false);
    const hasError = ref<boolean>(false);
    const analyzedCount = ref<number>(0);

    const isFischerRandom = computed<boolean>(() => game.variant === ChessVariant.FischerRandom);
    const canAnalyze = computed<boolean>(
        () => !["ongoing", "aborted"].includes(game.status.state) && game.algebraicMoves.length > 0,
    );
    const positionCount = computed<number>(() => game.history.length);
    const key = computed<string>(() => [game.history[0]?.fen, ...game.algebraicMoves].join(" "));
    const result = computed<GameAnalysis | null>(() => (canAnalyze.value ? (analyses.value[key.value] ?? null) : null));
    const activePosition = computed<AnalyzedPosition | null>(
        () => result.value?.positions[game.activeHalfmoveIndex] ?? null,
    );

    let search: AbortController | null = null;

    async function analyze(): Promise<void> {
        if (!canAnalyze.value || isAnalyzing.value) return;

        const currentSearch = new AbortController();
        const currentKey: string = key.value;
        const history: HistoryEntry[] = [...game.history];
        const positions: AnalyzedPosition[] = [];

        search = currentSearch;
        isAnalyzing.value = true;
        hasError.value = false;
        analyzedCount.value = 0;

        try {
            for (const entry of history) {
                positions.push(await analyzePosition(entry, currentSearch.signal));
                analyzedCount.value = positions.length;
            }

            const moves = gradeMoves(positions, history, isFischerRandom.value);
            analyses.value[currentKey] = { positions, moves, accuracies: getGameAccuracies(positions, moves) };
        } catch (error) {
            if (currentSearch.signal.aborted) return;

            hasError.value = true;
            console.error("Failed to analyze the game.", error);
        } finally {
            if (search === currentSearch) {
                search = null;
                isAnalyzing.value = false;
            }
        }
    }

    async function analyzePosition(
        { fen, checkedSquare }: Pick<HistoryEntry, "fen" | "checkedSquare">,
        signal: AbortSignal,
    ): Promise<AnalyzedPosition> {
        const { lines } = await StockfishService.search(
            {
                fen,
                isFischerRandom: isFischerRandom.value,
                lineCount,
                depth: searchDepth,
                time: maxSearchTime,
            },
            signal,
        );
        const side: number = fen.split(" ")[1] === "w" ? 1 : -1;
        const analyzedLines: AnalyzedLine[] = lines.map((line) => {
            const score: EngineScore = getWhiteScore(line, side);

            return { ...score, whiteChance: getWinChance(score), moves: line.moves.slice(0, lineLength) };
        });
        const [bestLine] = analyzedLines;

        if (!bestLine) {
            const whiteChance: number = checkedSquare ? getWinChance({ centipawns: null, mate: -side }) : 50;

            return {
                fen,
                centipawns: checkedSquare ? null : 0,
                mate: checkedSquare ? 0 : null,
                whiteChance,
                lines: [],
            };
        }

        const { centipawns, mate, whiteChance } = bestLine;

        return { fen, centipawns, mate, whiteChance, lines: analyzedLines };
    }

    function getWhiteScore({ centipawns, mate }: EngineLine, side: number): EngineScore {
        return {
            centipawns: centipawns === null ? null : centipawns * side,
            mate: mate === null ? null : mate * side,
        };
    }

    function cancel(): void {
        search?.abort();
        search = null;
        isAnalyzing.value = false;
    }

    watch(canAnalyze, (isAvailable) => {
        if (!isAvailable) cancel();
    });

    onBeforeUnmount(cancel);

    return {
        canAnalyze,
        isAnalyzing,
        hasError,
        analyzedCount,
        positionCount,
        isFischerRandom,
        result,
        activePosition,
        analyze,
        analyzePosition,
        cancel,
    };
}
