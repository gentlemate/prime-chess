import { Chess } from "../chess/Chess";
import { FischerRandomChess } from "../chess/FischerRandomChess";
import { PlayerDTO } from "../dto/PlayerDTO";
import { MoveDTO } from "../dto/MoveDTO";
import { LegalMovesDTO } from "../dto/LegalMovesDTO";
import { MaterialDTO } from "../dto/MaterialDTO";
import { HistoryEntry } from "../types/HistoryEntry";
import { GameStatus } from "../types/GameStatus";
import { PromotionPiece } from "../types/PromotionPiece";
import { chessboard, IChessboard } from "./chessboard";

export interface IChess {
    players: PlayerDTO[];
    getChessboard(): IChessboard;
    getLegalMoves(): LegalMovesDTO;
    getPremoves(): LegalMovesDTO;
    getHistory(): HistoryEntry[];
    getActivePlayerIndex(): number;
    getStatus(): GameStatus;
    hasMatingMaterial(color: string): boolean;
    getMaterial(halfmoveIndex?: number): MaterialDTO;
    isLegalMove(from: string, to: string): boolean;
    tryMove(from: string, to: string, promotion?: PromotionPiece): MoveDTO | null;
    cancelLastMove(): MoveDTO | null;
    toFen(): string;
}

function createPublicApi(chess: Chess): IChess {
    return {
        players: chess.serializePlayers(),
        getChessboard: () => chessboard.fromFen(chess.chessboard.toFen()),
        getLegalMoves: () => chess.serializeLegalMoves(),
        getPremoves: () => chess.getPremoves(),
        getHistory: () => [...chess.history],
        getActivePlayerIndex: () => chess.activePlayerIndex,
        getStatus: (): GameStatus => chess.getStatus(),
        hasMatingMaterial: (color: string): boolean => chess.hasMatingMaterial(color),
        getMaterial: (halfmoveIndex?: number): MaterialDTO => chess.getMaterial(halfmoveIndex),
        isLegalMove: (from: string, to: string): boolean => chess.isLegalMove(from, to),
        tryMove: (from: string, to: string, promotion?: PromotionPiece): MoveDTO | null =>
            chess.tryMove(from, to, promotion),
        cancelLastMove: (): MoveDTO | null => chess.cancelLastMove(),
        toFen: (): string => chess.toFen(),
    };
}

export const chess = {
    new: (): IChess => {
        const c: Chess = new Chess();
        return createPublicApi(c);
    },
    fromFen: (fen: string): IChess => {
        const c: Chess = new Chess(fen);
        return createPublicApi(c);
    },
    fischerRandom: (): IChess => {
        const c: Chess = new FischerRandomChess();
        return createPublicApi(c);
    },
    fischerRandomFromFen: (fen: string): IChess => {
        const c: Chess = new FischerRandomChess(fen);
        return createPublicApi(c);
    },
    fischerRandomById: (identifier: number | string): IChess => {
        const id: number | undefined = !Number.isNaN(Number(identifier)) ? Number(identifier) : undefined;
        const c: Chess = id === undefined ? new FischerRandomChess() : FischerRandomChess.fromId(id);
        return createPublicApi(c);
    },
};
