import type { ChessVariant } from "./ChessVariant.js";
import type { ClockState, SessionPlayer } from "./GameSession.js";
import type { TimeControl } from "./TimeControl.js";

export interface OpenGame {
    id: string;
    username: string | null;
    rating: number | null;
    variant: ChessVariant;
    timeControl: TimeControl;
    isRated: boolean;
    ratingRange: number | null;
}

export interface LiveGame {
    id: string;
    variant: ChessVariant;
    timeControl: TimeControl | null;
    isRated: boolean;
    fen: string;
    lastMove: { from: string; to: string };
    players: SessionPlayer[];
    clock: ClockState | null;
}
