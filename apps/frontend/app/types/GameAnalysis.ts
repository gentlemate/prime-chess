import type { EngineScore } from "./Engine";

export type MoveQuality = "brilliant" | "great" | "best" | "good" | "inaccuracy" | "mistake" | "blunder";

export interface Evaluation extends EngineScore {
    whiteChance: number;
}

export interface AnalyzedLine extends Evaluation {
    moves: string[];
}

export interface AnalyzedPosition extends Evaluation {
    fen: string;
    lines: AnalyzedLine[];
}

export interface GradedMove {
    quality: MoveQuality;
    accuracy: number;
}

export interface GameAnalysis {
    positions: AnalyzedPosition[];
    moves: GradedMove[];
    accuracies: number[];
}
