import { MoveType } from "../types/MoveType";
import { PieceName } from "../types/PieceName";
import { PromotionPiece } from "../types/PromotionPiece";
import { Pawn } from "../pieces/Pawn";
import { Capture } from "./Capture";
import { MoveDTO } from "../dto/MoveDTO";

export class Promotion extends Capture {
    static Pieces: PromotionPiece[] = ["q", "r", "b", "n"];

    promotionPiece: PromotionPiece = "q";

    getType(): MoveType {
        return MoveType.Promotion;
    }

    override carryOutMove(): void {
        if (this.fromSquare.piece) {
            this.toSquare.setPiece(this.promotionPiece as PieceName, this.fromSquare.piece.color);
        }
        this.fromSquare.piece = null;
    }

    override undoMove(): void {
        if (this.toSquare.piece) this.fromSquare.piece = new Pawn(this.toSquare.piece.color);
        this.toSquare.piece = this.capturedPiece;
    }

    override serialize(): MoveDTO {
        return {
            ...super.serialize(),
            isPromoting: true,
            promotion: this.promotionPiece,
        };
    }
}
