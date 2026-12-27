import type { SquareColors } from "./SquareColor";

export interface UserSettings {
    chessboardColor: SquareColors;
    premoves: boolean;
    pieceAnimation: boolean;
    autoQueen: boolean;
    chessboardSpin: boolean;
}

export interface StoredSettings {
    chessboardColor: string;
    premoves: boolean;
    pieceAnimation: boolean;
    autoQueen: boolean;
    chessboardSpin: boolean;
}
