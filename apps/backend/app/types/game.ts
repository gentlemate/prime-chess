import type { Chess } from "@primechess/chess-lib";
import type { GameClock } from "#services/game_clock";
import type { ChessVariant, GameOutcome, TimeControl } from "@primechess/types";

export interface Identity {
    userId: number | null;
    guestId: string | null;
    username: string | null;
}

export interface Game {
    id: string;
    variant: ChessVariant;
    timeControl: TimeControl | null;
    chess: Chess;
    players: Identity[];
    clock: GameClock | null;
    drawOfferIndex: number | null;
    outcome: GameOutcome | null;
}
