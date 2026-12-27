import type { SquareColors } from "./SquareColor";

export interface UserSettings {
    chessboardColor: SquareColors;
    pieceAnimation: boolean;
    autoQueen: boolean;
    chessboardSpin: boolean;
}

export interface StoredSettings {
    chessboardColor: string;
    pieceAnimation: boolean;
    autoQueen: boolean;
    chessboardSpin: boolean;
}
