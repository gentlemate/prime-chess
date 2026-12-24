import type { HttpContext } from "@adonisjs/core/http";
import transmit from "@adonisjs/transmit/services/main";
import { type Game } from "../types/game.js";
import { chess, type HistoryEntry } from "@primechess/chess-lib";
import { ChessVariant, type GameSession, type GameState } from "@primechess/types";

export default class GamesController {
    private static games = new Map<string, Game>();

    public async create({ request, response }: HttpContext) {
        const uid = request.header("x-uid");
        if (!uid) {
            return response.status(401).send({ error: "Missing UID" });
        }

        const { variant } = request.only(["variant"]);
        const gameId = crypto.randomUUID();

        const game: Game = {
            id: gameId,
            variant,
            chess: variant === ChessVariant.FischerRandom ? chess.fischerRandom() : chess.new(),
            uids: [uid],
        };

        GamesController.games.set(gameId, game);

        console.log(`[Game Created] Game ID: ${gameId}, UID: ${uid}`);

        return {
            gameId,
            playerIndex: 0,
            state: this.getState(game),
            session: this.getSession(game),
        };
    }

    public async join({ params, request, response }: HttpContext) {
        const uid = request.header("x-uid");
        if (!uid) {
            return response.status(401).send({ error: "Missing UID" });
        }

        const gameId = params.id;

        const game = GamesController.games.get(gameId);
        if (!game) {
            return response.status(404).send({ error: "Game not found" });
        }

        if (!game.uids.includes(uid)) {
            if (game.uids.length >= 2) {
                return response.status(403).send({ error: "Game is full" });
            }

            game.uids.push(uid);
            console.log(`[Player Joined] Game ID: ${gameId}, UID: ${uid}`);

            if (game.uids.length === 2) {
                console.log(`[Game Started] Game ID: ${gameId}`);
                this.broadcast(game, "player-joined");
            }
        } else {
            console.log(`[Player Reconnected] Game ID: ${gameId}, UID: ${uid}`);
        }

        return {
            gameId,
            playerIndex: game.uids.indexOf(uid),
            state: this.getState(game),
            session: this.getSession(game),
        };
    }

    public async move({ params, request, response }: HttpContext) {
        const uid = request.header("x-uid");
        if (!uid) {
            return response.status(401).send({ error: "Missing UID" });
        }

        const { from, to, promotion } = request.only(["from", "to", "promotion"]);
        const gameId = params.id;

        const game = GamesController.games.get(gameId);
        if (!game) {
            return response.status(404).send({ error: "Game not found" });
        }

        if (game.uids.length < 2) {
            return response.status(409).send({ error: "Game has not started" });
        }

        if (game.uids[game.chess.getActivePlayerIndex()] !== uid) {
            return response.status(403).send({ error: "Not your turn" });
        }

        const move = game.chess.tryMove(from, to, promotion);
        if (!move) {
            return response.status(422).send({ error: "Illegal move", from, to });
        }

        const data = {
            move: { from, to, promotion: move.promotion },
            ply: game.chess.getHistory().length - 1,
        };

        this.broadcast(game, "move", data);

        return data;
    }

    private getState(game: Game): GameState {
        const history: HistoryEntry[] = game.chess.getHistory();

        return {
            variant: game.variant,
            initialFen: history[0].fen,
            moves: history.slice(1).map(({ move }) => ({
                from: move!.fromSquare,
                to: move!.toSquare,
                promotion: move!.promotion,
            })),
        };
    }

    private getSession(game: Game): GameSession {
        return {
            hasStarted: game.uids.length === 2,
        };
    }

    private broadcast(game: Game, event: string, data: object = {}): void {
        transmit.broadcast(`games/${game.id}`, { event, ...data, session: this.getSession(game) });
    }
}
