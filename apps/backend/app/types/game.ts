import type { Chess } from "@primechess/chess-lib";
import type { GameClock } from "#services/game_clock";
import type { ChatMessage, ChessVariant, GameOutcome, Move, SpeedCategory, TimeControl } from "@primechess/types";

export interface Identity {
    userId: number | null;
    guestId: string | null;
    username: string | null;
}

export interface StoredMove extends Move {
    algebraic: string;
    time: number | null;
}

export interface Game {
    id: string;
    variant: ChessVariant;
    timeControl: TimeControl | null;
    chess: Chess;
    players: (Identity | null)[];
    clock: GameClock | null;
    firstMoveDeadline: number | null;
    firstMoveTimeout: NodeJS.Timeout | undefined;
    drawOfferIndex: number | null;
    rematchOfferIndex: number | null;
    rematchGameId: string | null;
    messages: ChatMessage[];
    outcome: GameOutcome | null;
    isPublic: boolean;
    ratingCategory: SpeedCategory | null;
    ratings: (number | null)[];
    ratingChanges: (number | null)[];
    moveTimes: (number | null)[];
    saving: Promise<void>;
    lastActivityAt: number;
}

export interface StoredGame {
    id: string;
    variant: ChessVariant;
    timeControl: TimeControl | null;
    initialFen: string;
    moves: StoredMove[];
    players: (Identity | null)[];
    times: number[] | null;
    drawOfferIndex: number | null;
    outcome: GameOutcome | null;
    isPublic: boolean;
    ratingCategory: SpeedCategory | null;
    ratings: (number | null)[];
    ratingChanges: (number | null)[];
}
