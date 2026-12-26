import { PieceDTO } from "./PieceDTO";

export type MaterialDTO = Record<
    string,
    {
        capturedPieces: PieceDTO[];
        advantage: number;
    }
>;
