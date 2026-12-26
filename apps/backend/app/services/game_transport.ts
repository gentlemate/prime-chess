import type { GameEvent } from "@primechess/types";
import type { RealtimeServer } from "#services/realtime";

export interface GameTransport {
    broadcast(gameId: string, event: GameEvent): void;
    sendToPlayers(gameId: string, event: GameEvent): void;
}

export const getGameRoom = (gameId: string): string => `games/${gameId}`;
export const getPlayersRoom = (gameId: string): string => `players/${gameId}`;
export const getSpectatorsRoom = (gameId: string): string => `spectators/${gameId}`;

export class SocketTransport implements GameTransport {
    private realtime: RealtimeServer;

    constructor(realtime: RealtimeServer) {
        this.realtime = realtime;
    }

    broadcast(gameId: string, event: GameEvent): void {
        this.realtime.to(getGameRoom(gameId)).emit("game:event", gameId, event);
    }

    sendToPlayers(gameId: string, event: GameEvent): void {
        this.realtime.to(getPlayersRoom(gameId)).emit("game:event", gameId, event);
    }
}
