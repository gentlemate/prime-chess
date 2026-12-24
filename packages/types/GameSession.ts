export type GameOutcome =
    | { state: "resignation"; winner: "w" | "b" }
    | { state: "timeout"; winner: "w" | "b" }
    | { state: "draw"; reason: "agreement" | "timeout" };

export type ClockState = {
    times: number[];
    runningIndex: number | null;
};

export type GameSession = {
    hasStarted: boolean;
    drawOfferIndex: number | null;
    outcome: GameOutcome | null;
    clock: ClockState | null;
};
