import type { ChessVariant } from "./ChessVariant.js";
import type { TimeControl } from "./TimeControl.js";

export interface OpenGame {
    id: string;
    username: string | null;
    rating: number | null;
    variant: ChessVariant;
    timeControl: TimeControl;
    isRated: boolean;
    ratingRange: number | null;
}
