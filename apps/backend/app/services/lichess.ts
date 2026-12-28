import { Readable } from "node:stream";
import { createZstdDecompress } from "node:zlib";
import type { StoredMove } from "../types/game.js";
import { openingMoveCount, type GameEnd } from "@primechess/types";
import { chess, type Chess, type Move } from "@primechess/chess-lib";
import { getOpening, type Opening } from "@primechess/chess-lib/openings";

export interface FinishedGame {
    moves: Omit<StoredMove, "time">[];
    opening: Opening | null;
    end: GameEnd;
}

interface PublishedGame {
    moves: string;
    result: string;
    termination: string;
}

const archiveUrl = "https://database.lichess.org/standard/lichess_db_standard_rated_2025-01.pgn.zst";
const downloadTimeout = 30_000;
const spareGameCount = 20;

const playMove = (game: Chess, notation: string): Move | null => {
    const rank = game.getActivePlayerIndex() === 0 ? 1 : 8;
    if (notation.startsWith("O-O-O")) return game.tryMove(`e${rank}`, `c${rank}`);
    if (notation.startsWith("O-O")) return game.tryMove(`e${rank}`, `g${rank}`);

    const parts = notation.match(/^([KQRBN]?)([a-h]?)([1-8]?)x?([a-h][1-8])(?:=([QRBN]))?/);
    if (!parts) return null;

    const [, piece, fromFile, fromRank, to, promotion] = parts;
    const legalMoves = game.getLegalMoves();
    const origins = Object.keys(legalMoves).filter(
        (from) => to in legalMoves[from] && from.startsWith(fromFile) && from.endsWith(fromRank),
    );

    for (const from of origins) {
        const move = game.tryMove(from, to, promotion?.toLowerCase() as StoredMove["promotion"]);
        if (!move) continue;
        if ((move.algebraic?.match(/^[KQRBNO]/)?.[0] ?? "") === piece) return move;

        game.cancelLastMove();
    }

    return null;
};

const getEnd = (game: Chess, { result, termination }: PublishedGame): GameEnd | null => {
    const status = game.getStatus();
    if (status.state !== "ongoing") return status;

    const isTimeout = termination === "Time forfeit";
    if (result === "1/2-1/2") return { state: "draw", reason: isTimeout ? "timeout" : "agreement" };
    if (result !== "1-0" && result !== "0-1") return null;

    return { state: isTimeout ? "timeout" : "resignation", winner: result === "1-0" ? "w" : "b" };
};

export const convertGame = (published: PublishedGame): FinishedGame | null => {
    const game = chess.new();
    const notations = published.moves
        .replace(/\{[^}]*\}/g, "")
        .split(/\s+/)
        .filter((text) => /^[KQRBNOa-h]/.test(text));
    const moves: FinishedGame["moves"] = [];

    for (const notation of notations) {
        const move = game.getStatus().state === "ongoing" ? playMove(game, notation) : null;
        if (!move) return null;

        moves.push({
            from: move.fromSquare,
            to: move.toSquare,
            promotion: move.promotion,
            algebraic: move.algebraic ?? "",
        });
    }

    if (moves.length < openingMoveCount) return null;

    const end = getEnd(game, published);

    return end && { moves, end, opening: getOpening(game.getHistory()) };
};

export class Lichess {
    async getFirstGames(count: number): Promise<FinishedGame[]> {
        const publishedGames = await this.download(count + spareGameCount);
        const games = publishedGames.map(convertGame).filter((game) => game !== null);
        if (games.length < count) throw new Error(`Only ${games.length} games could be read from Lichess`);

        return games.slice(0, count);
    }

    private async download(count: number): Promise<PublishedGame[]> {
        const response = await fetch(archiveUrl, { signal: AbortSignal.timeout(downloadTimeout) });
        if (!response.ok || !response.body) throw new Error(`Lichess answered with status ${response.status}`);

        const archive = Readable.fromWeb(response.body).compose(createZstdDecompress());
        const games: PublishedGame[] = [];
        let headers: Record<string, string> = {};
        let unfinishedLine = "";

        for await (const chunk of archive) {
            const lines = (unfinishedLine + chunk).split("\n");
            unfinishedLine = lines.pop()!;

            for (const line of lines) {
                const header = line.match(/^\[(\w+) "(.*)"\]$/);

                if (header) {
                    headers[header[1]] = header[2];
                } else if (line.trim()) {
                    games.push({ moves: line, result: headers.Result, termination: headers.Termination });
                    headers = {};
                }

                if (games.length === count) return games;
            }
        }

        return games;
    }
}

const lichess = new Lichess();

export default lichess;
