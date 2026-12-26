import type { GameSession } from "./GameSession.js";
import type { GameState } from "./GameState.js";
import type { Move } from "./Move.js";

export interface OnlineGame {
    gameId: string;
    playerIndex: number | null;
    state: GameState;
    session: GameSession;
}

export type PlayedMove = {
    move: Move;
    ply: number;
};

export type GameEvent =
    | { event: "player-joined" | "update"; session: GameSession }
    | ({ event: "move"; session: GameSession } & PlayedMove)
    | { event: "spectators"; count: number };
