export interface ComputerLevel {
    elo: number | null;
    depth?: number;
    time?: number;
    spread?: number;
}

export const computerLevels: ComputerLevel[] = [
    { elo: null, depth: 1, spread: 350 },
    { elo: null, depth: 2, spread: 180 },
    { elo: null, depth: 3, spread: 110 },
    { elo: 1320, time: 400 },
    { elo: 1500, time: 400 },
    { elo: 1700, time: 400 },
    { elo: 1900, time: 400 },
    { elo: 2100, time: 400 },
    { elo: 2400, time: 400 },
    { elo: null, time: 1000 },
];
