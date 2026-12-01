export type DrawReason = "stalemate" | "fifty-move-rule" | "threefold-repetition" | "insufficient-material";

export type GameStatus =
    { state: "ongoing" } | { state: "checkmate"; winner: "w" | "b" } | { state: "draw"; reason: DrawReason };
