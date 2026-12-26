import type { ChatMessage } from "./Chat.js";
import type { GameSession } from "./GameSession.js";
import type { GameState } from "./GameState.js";
import type { Move } from "./Move.js";

export interface OnlineGame {
    gameId: string;
    playerIndex: number | null;
    state: GameState;
    session: GameSession;
    messages: ChatMessage[];
}

export type PlayedMove = {
    move: Move;
    ply: number;
};

export type GameEvent =
    | { event: "player-joined" | "update"; session: GameSession }
    | ({ event: "move"; session: GameSession } & PlayedMove)
    | { event: "message"; message: ChatMessage }
    | { event: "spectators"; count: number };
