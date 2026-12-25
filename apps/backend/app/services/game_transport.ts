import transmit from "@adonisjs/transmit/services/main";
import type { GameEvent } from "@primechess/types";

export interface GameTransport {
    broadcast(gameId: string, event: GameEvent): void;
}

export class TransmitTransport implements GameTransport {
    broadcast(gameId: string, event: GameEvent): void {
        transmit.broadcast(`games/${gameId}`, event);
    }
}
