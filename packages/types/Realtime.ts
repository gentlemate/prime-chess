import type { GameEvent } from "./OnlineGame.js";

export interface ServerEvents {
    "game:event": (gameId: string, event: GameEvent) => void;
}

export interface ClientEvents {
    "game:listen": (gameId: string, respond: (isListening: boolean) => void) => void;
}
