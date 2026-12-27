import type { ChessVariant } from "./ChessVariant.js";
import type { SessionPlayer } from "./GameSession.js";
import type { GameState } from "./GameState.js";
import type { SpeedCategory } from "./SpeedCategory.js";
import type { TimeControl } from "./TimeControl.js";

export type GameEnd =
    | { state: "checkmate" | "resignation" | "timeout"; winner: "w" | "b" }
    | {
          state: "draw";
          reason:
              | "stalemate"
              | "fifty-move-rule"
              | "threefold-repetition"
              | "insufficient-material"
              | "agreement"
              | "timeout";
      };

export interface PlayedGame {
    id: string;
    variant: ChessVariant;
    timeControl: TimeControl | null;
    playerIndex: number;
    players: SessionPlayer[];
    end: GameEnd;
    moveCount: number;
    endedAt: string;
}

export const playedGameSorts = ["opponent", "result", "color", "speed", "moves", "rating", "date"] as const;

export type PlayedGameSort = (typeof playedGameSorts)[number];

export interface PlayedGamePage {
    games: PlayedGame[];
    total: number;
}

export interface SavedGame {
    id: string;
    players: SessionPlayer[];
    state: GameState;
    moveTimes: (number | null)[];
    finalTimes: number[] | null;
    endedAt: string;
}

export interface PlayerRating {
    value: number;
    isProvisional: boolean;
    gameCount: number;
}

export interface RatingPoint {
    gameId: string;
    value: number;
    endedAt: string;
}

export interface RatedGame {
    playerIndex: number;
    result: "won" | "drawn" | "lost";
    rating: number;
    ratingChange: number;
    opening: string | null;
    endedAt: string;
}

export interface PlayerStatistics {
    games: Record<SpeedCategory, RatedGame[]>;
    loadedAt: string;
}

export interface Profile {
    username: string;
    createdAt: string;
    ratings: Record<SpeedCategory, PlayerRating>;
    ratingHistory: Record<SpeedCategory, RatingPoint[]>;
    results: { won: number; drawn: number; lost: number };
    activity: { date: string; count: number }[];
}

export interface RankedPlayer extends PlayerRating {
    username: string;
}
