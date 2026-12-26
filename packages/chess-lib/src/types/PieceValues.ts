import { PieceName } from "./PieceName";

export const PieceValues: Record<PieceName, number> = {
    [PieceName.Pawn]: 1,
    [PieceName.Knight]: 3,
    [PieceName.Bishop]: 3,
    [PieceName.Rook]: 5,
    [PieceName.Queen]: 9,
    [PieceName.King]: 0,
};
