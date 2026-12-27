export interface EngineScore {
    centipawns: number | null;
    mate: number | null;
}

export interface EngineLine extends EngineScore {
    moves: string[];
}

export interface EngineRequest {
    fen: string;
    moves?: string[];
    isFischerRandom: boolean;
    lineCount?: number;
    elo?: number | null;
    depth?: number;
    time?: number;
}

export interface EngineResult {
    bestMove: string | null;
    lines: EngineLine[];
}
