import type { ChessVariant } from "./ChessVariant.js";
import type { TimeControl } from "./TimeControl.js";

export interface OpenGame {
    id: string;
    username: string | null;
    variant: ChessVariant;
    timeControl: TimeControl;
}
