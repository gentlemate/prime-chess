import type { SquareColors } from "./SquareColor";

export interface UserSettings {
    chessboardColor: SquareColors;
    chessboardSpin: boolean;
    pieceAnimation: boolean;
}

export interface StoredSettings {
    chessboardColor: string;
    chessboardSpin: boolean;
    pieceAnimation: boolean;
}
