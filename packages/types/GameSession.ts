export type GameOutcome = { state: "resignation"; winner: "w" | "b" } | { state: "draw"; reason: "agreement" };

export type GameSession = {
    hasStarted: boolean;
    drawOfferIndex: number | null;
    outcome: GameOutcome | null;
};
