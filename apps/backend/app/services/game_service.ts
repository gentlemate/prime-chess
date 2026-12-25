import { GameClock } from "#services/game_clock";
import { Exception } from "@adonisjs/core/exceptions";
import type { GameTransport } from "#services/game_transport";
import type { Game, Identity } from "../types/game.js";
import { chess, type HistoryEntry } from "@primechess/chess-lib";
import {
    ChessVariant,
    type GameOutcome,
    type GameSession,
    type GameState,
    type Move,
    type OnlineGame,
    type PlayedMove,
    type TimeControl,
} from "@primechess/types";

export class GameService {
    private games = new Map<string, Game>();
    private transport: GameTransport;

    constructor(transport: GameTransport) {
        this.transport = transport;
    }

    create(identity: Identity, variant: ChessVariant, timeControl: TimeControl | null): OnlineGame {
        const game: Game = {
            id: crypto.randomUUID(),
            variant,
            timeControl,
            chess: variant === ChessVariant.FischerRandom ? chess.fischerRandom() : chess.new(),
            players: [this.toPlayer(identity)],
            clock: timeControl ? new GameClock(timeControl, () => this.checkClock(game)) : null,
            drawOfferIndex: null,
            outcome: null,
        };

        this.games.set(game.id, game);

        return this.serialize(game, 0);
    }

    join(gameId: string, identity: Identity): OnlineGame {
        const game = this.find(gameId);
        const playerIndex = this.getPlayerIndex(game, identity);

        if (playerIndex !== -1) return this.serialize(game, playerIndex);
        if (game.players.length >= 2) throw new Exception("Game is full", { status: 403 });

        game.players.push(this.toPlayer(identity));
        this.transport.broadcast(game.id, { event: "player-joined", session: this.getSession(game) });

        return this.serialize(game, 1);
    }

    move(gameId: string, identity: Identity, { from, to, promotion }: Move): PlayedMove {
        const { game, playerIndex } = this.findPlayedGame(gameId, identity);

        if (game.chess.getActivePlayerIndex() !== playerIndex) {
            throw new Exception("Not your turn", { status: 403 });
        }

        const move = game.chess.tryMove(from, to, promotion);
        if (!move) throw new Exception("Illegal move", { status: 422 });

        game.clock?.press(playerIndex);
        if (this.isOver(game)) game.clock?.stop();
        if (game.drawOfferIndex !== playerIndex || this.isOver(game)) game.drawOfferIndex = null;

        const playedMove: PlayedMove = {
            move: { from, to, promotion: move.promotion },
            ply: game.chess.getHistory().length - 1,
        };

        this.transport.broadcast(game.id, { event: "move", ...playedMove, session: this.getSession(game) });

        return playedMove;
    }

    resign(gameId: string, identity: Identity): GameSession {
        const { game, playerIndex } = this.findPlayedGame(gameId, identity);
        this.finish(game, { state: "resignation", winner: this.getColor(1 - playerIndex) });

        return this.getSession(game);
    }

    offerDraw(gameId: string, identity: Identity): GameSession {
        const { game, playerIndex } = this.findPlayedGame(gameId, identity);

        if (game.drawOfferIndex === null) {
            this.setDrawOffer(game, playerIndex);
        } else if (game.drawOfferIndex !== playerIndex) {
            this.finish(game, { state: "draw", reason: "agreement" });
        }

        return this.getSession(game);
    }

    declineDraw(gameId: string, identity: Identity): GameSession {
        const { game, playerIndex } = this.findPlayedGame(gameId, identity);
        if (game.drawOfferIndex === 1 - playerIndex) this.setDrawOffer(game, null);

        return this.getSession(game);
    }

    isPlayer(gameId: string, identity: Identity): boolean {
        const game = this.games.get(gameId);

        return game !== undefined && this.getPlayerIndex(game, identity) !== -1;
    }

    private find(gameId: string): Game {
        const game = this.games.get(gameId);
        if (!game) throw new Exception("Game not found", { status: 404 });

        return game;
    }

    private findPlayedGame(gameId: string, identity: Identity): { game: Game; playerIndex: number } {
        const game = this.find(gameId);
        const playerIndex = this.getPlayerIndex(game, identity);

        if (playerIndex === -1) throw new Exception("Not a player of this game", { status: 403 });
        if (game.players.length < 2) throw new Exception("Game has not started", { status: 409 });

        this.checkClock(game);
        if (this.isOver(game)) throw new Exception("Game is over", { status: 409 });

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
        game.clock?.stop();
        this.setDrawOffer(game, null);
    }

    private setDrawOffer(game: Game, playerIndex: number | null): void {
        game.drawOfferIndex = playerIndex;
        this.transport.broadcast(game.id, { event: "update", session: this.getSession(game) });
    }

    private isOver(game: Game): boolean {
        return game.outcome !== null || game.chess.getStatus().state !== "ongoing";
    }

    private getColor(playerIndex: number): "w" | "b" {
        return playerIndex === 0 ? "w" : "b";
    }

    private toPlayer({ userId, guestId, username }: Identity): Identity {
        return userId === null ? { userId, guestId, username: null } : { userId, guestId: null, username };
    }

    private getPlayerIndex(game: Game, { userId, guestId }: Identity): number {
        return game.players.findIndex(
            (player) =>
                (player.userId !== null && player.userId === userId) ||
                (player.guestId !== null && player.guestId === guestId),
        );
    }

    private serialize(game: Game, playerIndex: number): OnlineGame {
        return { gameId: game.id, playerIndex, state: this.getState(game), session: this.getSession(game) };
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
            hasStarted: game.players.length === 2,
            players: game.players.map(({ username }) => ({ username })),
            drawOfferIndex: game.drawOfferIndex,
            outcome: game.outcome,
            clock: game.clock?.getState() ?? null,
        };
    }
}
