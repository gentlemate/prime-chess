import { ChessVariant, type GameOutcome, type GameState, type TimeControl } from "@primechess/types";
import type { Move } from "@primechess/chess-lib";
import { defineStore } from "pinia";

type GameType = "local" | "computer" | "online";

interface ComputerOpponent {
    level: number;
    playerIndex: number;
}

interface Game {
    type: GameType;
    id: string;
    state: GameState;
    isFinished: boolean;
    computer: ComputerOpponent | null;
}

export const useChessStore = defineStore("chess", () => {
    const game = ref<Game | null>(null);
    const liveGame = computed<Game | null>(() => (game.value?.isFinished ? null : game.value));

    function storeGame(
        type: GameType,
        options?: {
            id?: string;
            variant?: ChessVariant;
            timeControl?: TimeControl | null;
            state?: GameState;
            computer?: ComputerOpponent;
        },
    ) {
        game.value = {
            type,
            id: options?.id ?? crypto.randomUUID(),
            state: options?.state ?? {
                variant: options?.variant ?? ChessVariant.Standard,
                initialFen: null,
                moves: [],
                timeControl: options?.timeControl ?? null,
                outcome: null,
            },
            isFinished: false,
            computer: options?.computer ?? null,
        };
    }

    function storeInitialFen(fen: string) {
        if (!game.value) return;
        if (game.value.state.initialFen !== null) return;

        game.value.state.initialFen = fen;
    }

    function storeMove(move: Move) {
        game.value?.state.moves.push({
            from: move.fromSquare,
            to: move.toSquare,
            promotion: move.promotion,
        });
    }

    function storeOutcome(outcome: GameOutcome) {
        if (!game.value) return;

        game.value.state.outcome = outcome;
    }

    function setFinished(isFinished: boolean) {
        if (game.value) game.value.isFinished = isFinished;
    }

    function clearGame() {
        game.value = null;
    }

    return {
        game,
        liveGame,
        storeGame,
        storeInitialFen,
        storeMove,
        storeOutcome,
        setFinished,
        clearGame,
    };
});
