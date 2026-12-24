import type { HttpContext } from "@adonisjs/core/http";
import transmit from "@adonisjs/transmit/services/main";
import { type Game } from "../types/game.js";
import { GameClock } from "../services/game_clock.js";
import { createGameValidator } from "#validators/game";
import { chess, type HistoryEntry } from "@primechess/chess-lib";
import { ChessVariant, type GameOutcome, type GameSession, type GameState } from "@primechess/types";

export default class GamesController {
    private static games = new Map<string, Game>();

    public async create({ request, response }: HttpContext) {
        const uid = request.header("x-uid");
        if (!uid) {
            return response.status(401).send({ error: "Missing UID" });
        }

        const { variant, timeControl } = await request.validateUsing(createGameValidator);
        const gameId = crypto.randomUUID();

        const game: Game = {
            id: gameId,
            variant,
            timeControl,
            chess: variant === ChessVariant.FischerRandom ? chess.fischerRandom() : chess.new(),
            uids: [uid],
            clock: timeControl ? new GameClock(timeControl, () => this.checkClock(game)) : null,
            drawOfferIndex: null,
            outcome: null,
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

    public async move(ctx: HttpContext) {
        const player = this.findPlayer(ctx);
        if (!player) return;

        const { request, response } = ctx;
        const { game, playerIndex } = player;
        const { from, to, promotion } = request.only(["from", "to", "promotion"]);

        if (game.chess.getActivePlayerIndex() !== playerIndex) {
            return response.status(403).send({ error: "Not your turn" });
        }

        const move = game.chess.tryMove(from, to, promotion);
        if (!move) {
            return response.status(422).send({ error: "Illegal move", from, to });
        }

        game.clock?.press(playerIndex);
        if (this.isOver(game)) game.clock?.stop();
        if (game.drawOfferIndex !== playerIndex || this.isOver(game)) game.drawOfferIndex = null;

        const data = {
            move: { from, to, promotion: move.promotion },
            ply: game.chess.getHistory().length - 1,
        };

        this.broadcast(game, "move", data);

        return data;
    }

    public async resign(ctx: HttpContext) {
        const player = this.findPlayer(ctx);
        if (!player) return;

        const { game, playerIndex } = player;
        this.finish(game, { state: "resignation", winner: this.getColor(1 - playerIndex) });

        return this.getSession(game);
    }

    public async offerDraw(ctx: HttpContext) {
        const player = this.findPlayer(ctx);
        if (!player) return;

        const { game, playerIndex } = player;

        if (game.drawOfferIndex === null) {
            game.drawOfferIndex = playerIndex;
            this.broadcast(game, "update");
        } else if (game.drawOfferIndex !== playerIndex) {
            this.finish(game, { state: "draw", reason: "agreement" });
        }

        return this.getSession(game);
    }

    public async declineDraw(ctx: HttpContext) {
        const player = this.findPlayer(ctx);
        if (!player) return;

        const { game, playerIndex } = player;

        if (game.drawOfferIndex === 1 - playerIndex) {
            game.drawOfferIndex = null;
            this.broadcast(game, "update");
        }

        return this.getSession(game);
    }

    private findPlayer({ params, request, response }: HttpContext): { game: Game; playerIndex: number } | null {
        const uid = request.header("x-uid");
        if (!uid) {
            response.status(401).send({ error: "Missing UID" });
            return null;
        }

        const game = GamesController.games.get(params.id);
        if (!game) {
            response.status(404).send({ error: "Game not found" });
            return null;
        }

        const playerIndex = game.uids.indexOf(uid);
        if (playerIndex === -1) {
            response.status(403).send({ error: "Not a player of this game" });
            return null;
        }

        if (game.uids.length < 2) {
            response.status(409).send({ error: "Game has not started" });
            return null;
        }

        this.checkClock(game);

        if (this.isOver(game)) {
            response.status(409).send({ error: "Game is over" });
            return null;
        }

        return { game, playerIndex };
    }

    private checkClock(game: Game): void {
        const flaggedIndex = game.clock?.getFlaggedIndex() ?? null;
        if (flaggedIndex === null || this.isOver(game)) return;

        const winner = this.getColor(1 - flaggedIndex);

        this.finish(
            game,
            game.chess.hasMatingMaterial(winner) ? { state: "timeout", winner } : { state: "draw", reason: "timeout" },
        );
    }

    private finish(game: Game, outcome: GameOutcome): void {
        game.outcome = outcome;
        game.drawOfferIndex = null;
        game.clock?.stop();
        this.broadcast(game, "update");
    }

    private isOver(game: Game): boolean {
        return game.outcome !== null || game.chess.getStatus().state !== "ongoing";
    }

    private getColor(playerIndex: number): "w" | "b" {
        return playerIndex === 0 ? "w" : "b";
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
            timeControl: game.timeControl,
            outcome: game.outcome,
        };
    }

    private getSession(game: Game): GameSession {
        return {
            hasStarted: game.uids.length === 2,
            drawOfferIndex: game.drawOfferIndex,
            outcome: game.outcome,
            clock: game.clock?.getState() ?? null,
        };
    }

    private broadcast(game: Game, event: string, data: object = {}): void {
        transmit.broadcast(`games/${game.id}`, { event, ...data, session: this.getSession(game) });
    }
}
