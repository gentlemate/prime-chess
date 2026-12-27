export const openingMoveCount = 2;

export const drawOfferMoveCount = 10;

export type GameOutcome =
    | { state: "aborted" }
    | { state: "resignation"; winner: "w" | "b" }
    | { state: "timeout"; winner: "w" | "b" }
    | { state: "draw"; reason: "agreement" | "timeout" };

export type ClockState = {
    times: number[];
    runningIndex: number | null;
};

export type SessionPlayer = {
    username: string | null;
    rating: number | null;
    ratingChange: number | null;
};

export type GameSession = {
    hasStarted: boolean;
    isPublic: boolean;
    isRated: boolean;
    players: (SessionPlayer | null)[];
    drawOfferIndex: number | null;
    rematchOfferIndex: number | null;
    rematchGameId: string | null;
    outcome: GameOutcome | null;
    clock: ClockState | null;
    firstMoveTime: number | null;
};
