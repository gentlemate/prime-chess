import { type Chess } from "@primechess/chess-lib";
import { type ChessVariant, type GameOutcome, type TimeControl } from "@primechess/types";
import { type GameClock } from "../services/game_clock.js";

export interface Game {
    id: string;
    variant: ChessVariant;
    timeControl: TimeControl | null;
    chess: Chess;
    uids: string[];
    clock: GameClock | null;
    drawOfferIndex: number | null;
    outcome: GameOutcome | null;
}
