import type { ChessVariant } from "./ChessVariant.js";
import type { GameOutcome } from "./GameSession.js";
import type { Move } from "./Move.js";
import type { TimeControl } from "./TimeControl.js";

export interface GameState {
    variant: ChessVariant;
    initialFen: string | null;
    moves: Move[];
    timeControl: TimeControl | null;
    outcome: GameOutcome | null;
}
