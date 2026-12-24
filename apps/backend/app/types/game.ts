import { type Chess } from "@primechess/chess-lib";
import { type ChessVariant, type GameOutcome } from "@primechess/types";

export interface Game {
    id: string;
    variant: ChessVariant;
    chess: Chess;
    uids: string[];
    drawOfferIndex: number | null;
    outcome: GameOutcome | null;
}
