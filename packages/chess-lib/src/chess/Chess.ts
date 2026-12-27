import { Directions } from "../coordinates/Directions";
import { PieceName } from "../types/PieceName";
import { PieceValues } from "../types/PieceValues";
import { PlayerColor } from "../types/PlayerColor";
import { LegalMoves } from "../types/LegalMoves";
import { HistoryEntry } from "../types/HistoryEntry";
import { GameStatus } from "../types/GameStatus";
import { PromotionPiece } from "../types/PromotionPiece";
import { Fen } from "../fen/Fen";
import { Piece } from "../pieces/Piece";
import { Player } from "../players/Player";
import { Move } from "../moves/Move";
import { Capture } from "../moves/Capture";
import { Castling } from "../moves/Castling";
import { Promotion } from "../moves/Promotion";
import { EnPassantCapture } from "../moves/EnPassantCapture";
import { Chessboard } from "../board/Chessboard";
import { PlayerDTO } from "../dto/PlayerDTO";
import { MoveDTO } from "../dto/MoveDTO";
import { LegalMovesDTO } from "../dto/LegalMovesDTO";
import { MaterialDTO } from "../dto/MaterialDTO";
import { PieceDTO } from "../dto/PieceDTO";

export class Chess {
    static CapturedPiecesOrder: string[] = ["p", "n", "b", "r", "q"];

    players: Player[];
    chessboard: Chessboard;
    activePlayerIndex: number = 0;
    halfmoveClock: number = 0;
    fullmoveNumber: number = 1;
    history: HistoryEntry[] = [];
    legalMoves: LegalMoves = {};
    positionKeys: string[] = [];
    status: GameStatus = { state: "ongoing" };

    constructor(fenString = Fen.InitialFenString) {
        const fen: Fen = Fen.fromString(fenString);

        this.players = [
            new Player(PlayerColor.White, "Whites", Directions.Up, fen.castlingRecord[PlayerColor.White]),
            new Player(PlayerColor.Black, "Blacks", Directions.Down, fen.castlingRecord[PlayerColor.Black]),
        ];

        this.chessboard = new Chessboard(fen.position);
        this.setKingSquares();
        this.setCastlingSquares();

        this.activePlayerIndex = Math.max(
            0,
            this.players.findIndex((p) => (p.color as string) === fen.activePlayer),
        );
        const activePlayer: Player = this.getActivePlayer();
        fen.activePlayer = activePlayer.color;
        activePlayer.isChecked = this.chessboard.isChecked(activePlayer);

        this.halfmoveClock = fen.halfmoveClock;
        this.fullmoveNumber = fen.fullmoveNumber;

        this.history.push({
            fen: fen.toString(),
            move: null,
            checkedSquare: activePlayer.isChecked ? (activePlayer.kingSquare?.name ?? null) : null,
        });

        this.setLegalMoves();
    }

    getActivePlayer(): Player {
        return this.players[this.activePlayerIndex];
    }

    setNextPlayer(): void {
        this.activePlayerIndex = (this.activePlayerIndex + 1) % this.players.length;
    }

    setPreviousPlayer(): void {
        this.activePlayerIndex = (this.activePlayerIndex - 1 + this.players.length) % this.players.length;
    }

    isLegalMove(fromSquareName: string, toSquareName: string): boolean {
        return fromSquareName in this.legalMoves && toSquareName in this.legalMoves[fromSquareName];
    }

    getLegalMove(fromSquareName: string, toSquareName: string): Move | null {
        return this.isLegalMove(fromSquareName, toSquareName) ? this.legalMoves[fromSquareName][toSquareName] : null;
    }

    getHalfmove(moveIndex: number): MoveDTO | null {
        return moveIndex >= 0 && moveIndex < this.history.length ? this.history[moveIndex].move : null;
    }

    getAlgebraicMoves(): string[] {
        return this.history.slice(1).map((historyEntry) => historyEntry?.move?.algebraic ?? "");
    }

    setKingSquares(): void {
        for (const square of this.chessboard.squares.values()) {
            const piece: Piece | null = square.piece;
            if (!piece || piece.getName() !== PieceName.King) {
                continue;
            }

            const player: Player | undefined = this.players.find((p) => p.color === piece.color);
            if (!player) throw new Error(`No player found for color ${piece.color}`);
            if (player.kingSquare) throw new Error(`Two kings found for player ${player.color}`);

            player.kingSquare = square;
        }

        for (const player of this.players) {
            if (!player.kingSquare) throw new Error(`No king found for player ${player.color}`);
        }
    }

    setCastlingSquares(): void {}

    setLegalMoves(): void {
        const player: Player = this.getActivePlayer();
        if (player.kingSquare) {
            const fenString: string | null = this.history.length > 0 ? this.history[this.history.length - 1].fen : null;
            const enPassantTarget: string | null = fenString ? Fen.fromString(fenString).enPassantTarget : null;
            this.legalMoves = this.chessboard.getLegalMoves(player, enPassantTarget);
        }

        this.positionKeys = this.positionKeys.slice(0, this.history.length - 1);
        this.positionKeys.push(this.getPositionKey());
        this.status = this.computeStatus();

        if (this.status.state !== "ongoing") {
            this.legalMoves = {};
        }
    }

    getPremoves(): LegalMovesDTO {
        if (this.status.state !== "ongoing") {
            return {};
        }

        const player: Player = this.players[(this.activePlayerIndex + 1) % this.players.length];
        const premoves: LegalMovesDTO = {};

        for (const square of this.chessboard.squares.values()) {
            if (!square.piece || !square.isOccupiedByAlly(player.color)) continue;

            const toSquares = square.piece.getPremoveSquares(player, square, this.chessboard);
            if (toSquares.length === 0) continue;

            premoves[square.name] = Object.fromEntries(toSquares.map((toSquare) => [toSquare.name, true]));
        }

        return premoves;
    }

    getStatus(): GameStatus {
        return this.status;
    }

    computeStatus(): GameStatus {
        const activePlayer: Player = this.getActivePlayer();

        if (Object.keys(this.legalMoves).length === 0) {
            if (activePlayer.isChecked) {
                const winner: Player =
                    this.players[(this.activePlayerIndex - 1 + this.players.length) % this.players.length];
                return { state: "checkmate", winner: winner.color as "w" | "b" };
            }
            return { state: "draw", reason: "stalemate" };
        }

        if (this.hasInsufficientMaterial()) {
            return { state: "draw", reason: "insufficient-material" };
        }

        if (this.halfmoveClock >= 100) {
            return { state: "draw", reason: "fifty-move-rule" };
        }

        const currentKey: string = this.positionKeys[this.positionKeys.length - 1];
        if (this.positionKeys.filter((key) => key === currentKey).length >= 3) {
            return { state: "draw", reason: "threefold-repetition" };
        }

        return { state: "ongoing" };
    }

    getPositionKey(): string {
        const [position, activePlayer, castlingRights, enPassantTarget] = this.toFen().split(" ");
        const canCaptureEnPassant: boolean = Object.values(this.legalMoves).some((moves) =>
            Object.values(moves).some((move) => move instanceof EnPassantCapture),
        );

        return [position, activePlayer, castlingRights, canCaptureEnPassant ? enPassantTarget : "-"].join(" ");
    }

    hasInsufficientMaterial(): boolean {
        const pieceSquares = [...this.chessboard.squares.values()].filter(
            (square) => square.piece !== null && square.piece.getName() !== PieceName.King,
        );

        if (pieceSquares.length === 0) {
            return true;
        }

        const pieceNames: PieceName[] = pieceSquares.map((square) => square.piece!.getName());

        if (pieceSquares.length === 1 && [PieceName.Bishop, PieceName.Knight].includes(pieceNames[0])) {
            return true;
        }

        if (pieceNames.every((name) => name === PieceName.Bishop)) {
            const squareColors = new Set(pieceSquares.map((square) => (square.position.x + square.position.y) % 2));
            return squareColors.size === 1;
        }

        return false;
    }

    hasMatingMaterial(color: string): boolean {
        const pieceSquares = [...this.chessboard.squares.values()].filter(
            (square) => square.piece?.color === color && square.piece.getName() !== PieceName.King,
        );
        const pieceNames: PieceName[] = pieceSquares.map((square) => square.piece!.getName());

        if (pieceNames.length === 0) {
            return false;
        }

        if (pieceNames.length === 1 && pieceNames[0] === PieceName.Knight) {
            return false;
        }

        if (pieceNames.every((name) => name === PieceName.Bishop)) {
            const squareColors = new Set(pieceSquares.map((square) => (square.position.x + square.position.y) % 2));
            return squareColors.size > 1;
        }

        return true;
    }

    getMaterial(halfmoveIndex: number = this.history.length - 1): MaterialDTO {
        const index: number = Math.min(Math.max(halfmoveIndex, 0), this.history.length - 1);
        const position: string = Fen.fromString(this.history[index].fen).position;
        const points: Record<string, number> = { [PlayerColor.White]: 0, [PlayerColor.Black]: 0 };

        for (const letter of position.replace(/[^a-z]/gi, "")) {
            const name: string = letter.toLowerCase();
            points[letter === name ? PlayerColor.Black : PlayerColor.White] += PieceValues[name as PieceName];
        }

        const capturedPieces: PieceDTO[] = this.history
            .slice(1, index + 1)
            .flatMap(({ move }) => move?.capturedPiece ?? [])
            .sort((a, b) => Chess.CapturedPiecesOrder.indexOf(a.name) - Chess.CapturedPiecesOrder.indexOf(b.name));

        return Object.fromEntries(
            [PlayerColor.White, PlayerColor.Black].map((color) => {
                const opponent: PlayerColor = color === PlayerColor.White ? PlayerColor.Black : PlayerColor.White;
                return [
                    color,
                    {
                        capturedPieces: capturedPieces.filter((piece) => piece.color === opponent),
                        advantage: points[color] - points[opponent],
                    },
                ];
            }),
        );
    }

    storeHistoryEntry(move: MoveDTO, enPassantTarget: string | null): void {
        const activePlayer: Player = this.getActivePlayer();
        const fen: Fen = new Fen(
            this.chessboard.toFen(),
            activePlayer.color,
            Object.fromEntries(this.players.map((p) => [p.color as string, p.castlingRights])),
            enPassantTarget,
            this.halfmoveClock,
            this.fullmoveNumber,
        );

        this.history.push({
            fen: fen.toString(),
            move,
            checkedSquare: activePlayer.isChecked ? (activePlayer.kingSquare?.name ?? null) : null,
        });
    }

    playMove(move: Move): void {
        const isPawnMove: boolean = move.fromSquare.piece?.getName() === PieceName.Pawn;
        const moveDTO: MoveDTO = { ...move.serialize(), algebraic: this.getSan(move) };
        this.getActivePlayer().isChecked = false;
        move.carryOutMove();
        this.getActivePlayer().kingSquare = this.chessboard.findKingSquare(this.getActivePlayer().color);
        this.getActivePlayer().updateCastlingRights(move);
        for (const player of this.players) {
            if (player !== this.getActivePlayer()) {
                player.revokeCastlingRightsForRookSquare(move.toSquare.name);
            }
        }
        this.setNextPlayer();
        if (this.activePlayerIndex === 0) this.fullmoveNumber++;
        this.halfmoveClock = isPawnMove || move instanceof Capture ? 0 : this.halfmoveClock + 1;
        this.getActivePlayer().isChecked = this.chessboard.isChecked(this.getActivePlayer());
        this.storeHistoryEntry(moveDTO, move.enPassantTarget);
        this.setLegalMoves();
        if (this.getActivePlayer().isChecked) {
            moveDTO.algebraic += Object.keys(this.legalMoves).length === 0 ? "#" : "+";
        }
    }

    getSan(move: Move): string {
        if (move instanceof Castling) {
            return move.toString();
        }

        const piece: Piece | null = move.fromSquare.piece;
        if (!piece) {
            return "";
        }

        const pieceName: PieceName = piece.getName();
        const isCapture: boolean = move instanceof Capture && move.capturedPiece !== null;
        let san: string = "";

        if (pieceName === PieceName.Pawn) {
            if (isCapture) san += this.chessboard.files[move.fromSquare.position.x] + "x";
        } else {
            san += pieceName.toUpperCase() + this.getDisambiguation(move);
            if (isCapture) san += "x";
        }

        san += move.toSquare.name;

        if (move instanceof Promotion) {
            san += "=" + move.promotionPiece.toUpperCase();
        }

        return san;
    }

    getDisambiguation(move: Move): string {
        const pieceName: PieceName | undefined = move.fromSquare.piece?.getName();
        const rivals: Move[] = [];

        for (const [fromSquareName, moves] of Object.entries(this.legalMoves)) {
            const rival: Move | undefined = moves[move.toSquare.name];
            if (
                fromSquareName !== move.fromSquare.name &&
                rival &&
                !(rival instanceof Castling) &&
                rival.fromSquare.piece?.getName() === pieceName
            ) {
                rivals.push(rival);
            }
        }

        if (rivals.length === 0) {
            return "";
        }

        const file: string = this.chessboard.files[move.fromSquare.position.x];
        const rank: string = this.chessboard.ranks[move.fromSquare.position.y];

        if (!rivals.some((rival) => rival.fromSquare.position.x === move.fromSquare.position.x)) return file;
        if (!rivals.some((rival) => rival.fromSquare.position.y === move.fromSquare.position.y)) return rank;
        return file + rank;
    }

    tryMove(fromSquareName: string, toSquareName: string, promotionPiece: PromotionPiece = "q"): MoveDTO | null {
        const move: Move | null = this.getLegalMove(fromSquareName, toSquareName);
        if (!move) {
            return null;
        }

        if (move instanceof Promotion) {
            if (!Promotion.Pieces.includes(promotionPiece)) {
                return null;
            }
            move.promotionPiece = promotionPiece;
        }

        this.playMove(move);
        return this.history[this.history.length - 1].move;
    }

    cancelLastMove(): MoveDTO | null {
        if (this.history.length <= 1) {
            return null;
        }

        const move: MoveDTO | null = this.history.pop()?.move ?? null;
        const fenString: string = this.history[this.history.length - 1].fen;
        const fen: Fen = Fen.fromString(fenString);

        this.getActivePlayer().isChecked = false;
        if (move) this.chessboard.undoMove(move);
        this.fullmoveNumber = fen.fullmoveNumber;
        this.halfmoveClock = fen.halfmoveClock;
        this.setPreviousPlayer();
        for (const player of this.players) {
            player.castlingRights = fen.castlingRecord[player.color];
        }
        const activePlayer: Player = this.getActivePlayer();
        activePlayer.kingSquare = this.chessboard.findKingSquare(activePlayer.color);
        activePlayer.isChecked = this.chessboard.isChecked(activePlayer);
        this.setLegalMoves();

        return move;
    }

    serializePlayers(): PlayerDTO[] {
        return this.players.map((p) => p.serialize());
    }

    serializeLegalMoves(): LegalMovesDTO {
        return Object.fromEntries(
            Object.entries(this.legalMoves).map(([from, tos]) => [
                from,
                Object.fromEntries(Object.keys(tos).map((to) => [to, true])),
            ]),
        );
    }

    toFen(): string {
        return this.history.length > 0 ? this.history[this.history.length - 1].fen : "";
    }
}
