import type { ChessVariant } from "./ChessVariant.js";
import type { LiveGame, OpenGame } from "./Lobby.js";
import type { GameEvent } from "./OnlineGame.js";
import type { TimeControl } from "./TimeControl.js";

export interface MatchRequest {
    variant: ChessVariant;
    timeControl: TimeControl;
    isRated: boolean;
    ratingRange: number | null;
}

export interface ServerEvents {
    "game:event": (gameId: string, event: GameEvent) => void;
    "matchmaking:found": (gameId: string) => void;
    "lobby:update": (openGames: OpenGame[]) => void;
    "live:update": (liveGames: LiveGame[]) => void;
}

export interface ClientEvents {
    "game:listen": (gameId: string, respond: (isListening: boolean) => void) => void;
    "game:leave": (gameId: string) => void;
    "matchmaking:search": (request: MatchRequest, respond: (isSearching: boolean) => void) => void;
    "matchmaking:cancel": () => void;
    "lobby:listen": (respond: (openGames: OpenGame[]) => void) => void;
    "lobby:leave": () => void;
    "lobby:join": (openGameId: string, respond: (gameId: string | null) => void) => void;
    "live:listen": (respond: (liveGames: LiveGame[]) => void) => void;
    "live:leave": () => void;
}
