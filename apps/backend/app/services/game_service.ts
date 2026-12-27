import { randomInt } from "node:crypto";
import { GameClock } from "#services/game_clock";
import logger from "@adonisjs/core/services/logger";
import { Exception } from "@adonisjs/core/exceptions";
import type { GameTransport } from "#services/game_transport";
import type { GameRepository } from "#services/game_repository";
import type { Game, Identity, StoredGame } from "../types/game.js";
import { chess, type Chess, type HistoryEntry } from "@primechess/chess-lib";
import {
    ChessVariant,
    drawOfferMoveCount,
    getSpeedCategory,
    openingMoveCount,
    type ChatMessage,
    type GameEvent,
    type GameOutcome,
    type GameSession,
    type GameState,
    type LiveGame,
    type Move,
    type OnlineGame,
    type PlayedMove,
    type SavedGame,
    type SideChoice,
    type TimeControl,
} from "@primechess/types";

const idleLimit = 24 * 60 * 60 * 1000;
const liveGameCount = 3;
const messageLimit = 100;
const floodLimit = 5;
const floodPeriod = 10 * 1000;
const defaultFirstMoveLimit = 30 * 1000;

export class GameService {
    private games = new Map<string, Game>();
    private loadings = new Map<string, Promise<Game | null>>();
    private repository: GameRepository;
    private transport: GameTransport;
    private onPublicChange: () => void;
    private firstMoveLimit: number;

    constructor(
        repository: GameRepository,
        transport: GameTransport,
        onPublicChange: () => void = () => {},
        firstMoveLimit: number = defaultFirstMoveLimit,
    ) {
        this.repository = repository;
        this.transport = transport;
        this.onPublicChange = onPublicChange;
        this.firstMoveLimit = firstMoveLimit;
    }

    async create(
        identity: Identity,
        variant: ChessVariant,
        timeControl: TimeControl | null,
        side: SideChoice,
    ): Promise<OnlineGame> {
        const player = this.toPlayer(identity);
        const playerIndex = this.pickPlayerIndex(side);
        const game = this.start(variant, timeControl, playerIndex === 0 ? [player, null] : [null, player]);
        await this.save(game);

        return this.serialize(game, playerIndex);
    }

    async createMatch(
        opponents: [Identity, Identity],
        variant: ChessVariant,
        timeControl: TimeControl,
        isRated: boolean,
    ): Promise<string> {
        const players = opponents.map((identity) => this.toPlayer(identity));
        if (this.pickPlayerIndex("random") === 1) players.reverse();

        const game = this.start(variant, timeControl, players, true);
        if (isRated) await this.setRatings(game);
        await this.save(game);

        return game.id;
    }

    async review(gameId: string): Promise<SavedGame> {
        const game = await this.repository.findFinished(gameId);
        if (!game) throw new Exception("Game not found", { status: 404 });

        return game;
    }

    async join(gameId: string, identity: Identity): Promise<OnlineGame> {
        const game = await this.find(gameId);
        const playerIndex = this.getPlayerIndex(game, identity);

        if (playerIndex !== -1) return this.serialize(game, playerIndex);

        const freeIndex = game.players.indexOf(null);
        if (freeIndex === -1) return this.serialize(game, null);

        game.players[freeIndex] = this.toPlayer(identity);
        game.lastActivityAt = Date.now();
        this.broadcast(game, { event: "player-joined", session: this.getSession(game) });
        await this.save(game);

        return this.serialize(game, freeIndex);
    }

    async move(gameId: string, identity: Identity, { from, to, promotion }: Move): Promise<PlayedMove> {
        const { game, playerIndex } = await this.findPlayedGame(gameId, identity);

        if (game.chess.getActivePlayerIndex() !== playerIndex) {
            throw new Exception("Not your turn", { status: 403 });
        }

        const move = game.chess.tryMove(from, to, promotion);
        if (!move) throw new Exception("Illegal move", { status: 422 });

        game.clock?.press(playerIndex);
        game.moveTimes.push(game.clock?.getState().times[playerIndex] ?? null);
        if (this.isOver(game)) game.clock?.stop();
        this.awaitFirstMove(game);
        if (game.drawOfferIndex !== playerIndex || this.isOver(game)) game.drawOfferIndex = null;
        game.lastActivityAt = Date.now();

        const playedMove: PlayedMove = {
            move: { from, to, promotion: move.promotion },
            ply: game.chess.getHistory().length - 1,
        };

        this.broadcast(game, { event: "move", ...playedMove, session: this.getSession(game) });
        await this.save(game);

        return playedMove;
    }

    async abort(gameId: string, identity: Identity): Promise<GameSession> {
        const { game } = await this.findPlayedGame(gameId, identity);
        if (this.hasOpened(game)) throw new Exception("Both players have already moved", { status: 409 });

        await this.finish(game, { state: "aborted" });

        return this.getSession(game);
    }

    async resign(gameId: string, identity: Identity): Promise<GameSession> {
        const { game, playerIndex } = await this.findPlayedGame(gameId, identity);
        await this.finish(game, { state: "resignation", winner: this.getColor(1 - playerIndex) });

        return this.getSession(game);
    }

    async offerDraw(gameId: string, identity: Identity): Promise<GameSession> {
        const { game, playerIndex } = await this.findPlayedGame(gameId, identity);

        if (game.drawOfferIndex === null) {
            if (game.moveTimes.length < drawOfferMoveCount) {
                throw new Exception("Too early to offer a draw", { status: 409 });
            }

            await this.setDrawOffer(game, playerIndex);
        } else if (game.drawOfferIndex !== playerIndex) {
            await this.finish(game, { state: "draw", reason: "agreement" });
        }

        return this.getSession(game);
    }

    async declineDraw(gameId: string, identity: Identity): Promise<GameSession> {
        const { game, playerIndex } = await this.findPlayedGame(gameId, identity);
        if (game.drawOfferIndex === 1 - playerIndex) await this.setDrawOffer(game, null);

        return this.getSession(game);
    }

    async offerRematch(gameId: string, identity: Identity): Promise<GameSession> {
        const { game, playerIndex } = await this.findFinishedGame(gameId, identity);
        if (game.rematchGameId !== null) return this.getSession(game);

        if (game.rematchOfferIndex === 1 - playerIndex) {
            const rematch = this.start(game.variant, game.timeControl, [...game.players].reverse(), game.isPublic);
            game.rematchOfferIndex = null;
            game.rematchGameId = rematch.id;
            if (game.ratingCategory !== null) await this.setRatings(rematch);
            await this.save(rematch);
        } else {
            game.rematchOfferIndex = playerIndex;
        }

        this.broadcast(game, { event: "update", session: this.getSession(game) });

        return this.getSession(game);
    }

    async declineRematch(gameId: string, identity: Identity): Promise<GameSession> {
        const { game } = await this.findFinishedGame(gameId, identity);

        if (game.rematchOfferIndex !== null) {
            game.rematchOfferIndex = null;
            this.broadcast(game, { event: "update", session: this.getSession(game) });
        }

        return this.getSession(game);
    }

    withdrawRematch(gameId: string, identity: Identity): void {
        const game = this.games.get(gameId);
        if (!game || game.rematchOfferIndex === null) return;
        if (game.rematchOfferIndex !== this.getPlayerIndex(game, identity)) return;

        game.rematchOfferIndex = null;
        this.broadcast(game, { event: "update", session: this.getSession(game) });
    }

    async sendMessage(gameId: string, identity: Identity, text: string): Promise<ChatMessage> {
        const game = await this.find(gameId);
        const playerIndex = this.getPlayerIndex(game, identity);

        if (playerIndex === -1) throw new Exception("Not a player of this game", { status: 403 });
        if (!this.hasStarted(game)) throw new Exception("Game has not started", { status: 409 });

        const now = Date.now();
        const recentCount = game.messages.filter(
            (message) => message.playerIndex === playerIndex && now - Date.parse(message.sentAt) < floodPeriod,
        ).length;
        if (recentCount >= floodLimit) throw new Exception("Too many messages", { status: 429 });

        const message: ChatMessage = {
            id: crypto.randomUUID(),
            playerIndex,
            text,
            sentAt: new Date(now).toISOString(),
        };

        game.messages = [...game.messages, message].slice(-messageLimit);
        this.transport.sendToPlayers(game.id, { event: "message", message });

        return message;
    }

    async getRole(gameId: string, identity: Identity): Promise<"player" | "spectator" | null> {
        const game = this.games.get(gameId) ?? (await this.load(gameId));
        if (!game) return null;
        if (this.getPlayerIndex(game, identity) !== -1) return "player";

        return this.hasStarted(game) ? "spectator" : null;
    }

    getLiveGames(): LiveGame[] {
        return [...this.games.values()]
            .filter((game) => game.isPublic && game.moveTimes.length > 0 && !this.isOver(game))
            .sort((first, second) => this.getAverageRating(second) - this.getAverageRating(first))
            .slice(0, liveGameCount)
            .map((game) => {
                const { fen, move } = game.chess.getHistory().at(-1)!;
                const { players, clock, isRated } = this.getSession(game);

                return {
                    id: game.id,
                    variant: game.variant,
                    timeControl: game.timeControl,
                    isRated,
                    fen,
                    lastMove: { from: move!.fromSquare, to: move!.toSquare },
                    players: players.map((player) => player!),
                    clock,
                };
            });
    }

    async cleanUp(now: number = Date.now()): Promise<void> {
        for (const game of this.games.values()) {
            if (now - game.lastActivityAt < idleLimit) continue;

            game.clock?.stop();
            clearTimeout(game.firstMoveTimeout);
            this.games.delete(game.id);
        }

        const before = new Date(now - idleLimit);
        await this.repository.deleteUnjoined(before);
        await this.repository.abortUnplayed(before, [...this.games.keys()]);
    }

    private async find(gameId: string): Promise<Game> {
        const game = this.games.get(gameId) ?? (await this.load(gameId));
        if (!game) throw new Exception("Game not found", { status: 404 });

        return game;
    }

    private async findPlayedGame(gameId: string, identity: Identity): Promise<{ game: Game; playerIndex: number }> {
        const game = await this.find(gameId);
        const playerIndex = this.getPlayerIndex(game, identity);

        if (playerIndex === -1) throw new Exception("Not a player of this game", { status: 403 });
        if (!this.hasStarted(game)) throw new Exception("Game has not started", { status: 409 });

        await this.checkClock(game);
        if (this.isOver(game)) throw new Exception("Game is over", { status: 409 });

        return { game, playerIndex };
    }

    private async findFinishedGame(gameId: string, identity: Identity): Promise<{ game: Game; playerIndex: number }> {
        const game = await this.find(gameId);
        const playerIndex = this.getPlayerIndex(game, identity);

        if (playerIndex === -1) throw new Exception("Not a player of this game", { status: 403 });
        if (!this.isOver(game)) throw new Exception("Game is not over", { status: 409 });
        if (game.outcome?.state === "aborted") throw new Exception("Game was aborted", { status: 409 });

        return { game, playerIndex };
    }

    private broadcast(game: Game, event: GameEvent): void {
        this.transport.broadcast(game.id, event);
        if (game.isPublic) this.onPublicChange();
    }

    private async setRatings(game: Game): Promise<void> {
        const category = getSpeedCategory(game.timeControl!);

        game.ratingCategory = category;
        game.ratings = await Promise.all(
            game.players.map((player) => this.repository.findRating(player!.userId!, category)),
        );
    }

    private getAverageRating({ ratings }: Game): number {
        return ratings.reduce<number>((sum, rating) => sum + (rating ?? 0), 0) / ratings.length;
    }

    private load(gameId: string): Promise<Game | null> {
        const loading =
            this.loadings.get(gameId) ??
            this.repository
                .find(gameId)
                .then((storedGame) => (storedGame ? this.restore(storedGame) : null))
                .finally(() => this.loadings.delete(gameId));

        this.loadings.set(gameId, loading);

        return loading;
    }

    private restore({ initialFen, moves, times, ...storedGame }: StoredGame): Game {
        const board: Chess =
            storedGame.variant === ChessVariant.FischerRandom
                ? chess.fischerRandomFromFen(initialFen)
                : chess.fromFen(initialFen);

        moves.forEach(({ from, to, promotion }) => board.tryMove(from, to, promotion));

        const game: Game = {
            ...storedGame,
            chess: board,
            clock: storedGame.timeControl
                ? new GameClock(storedGame.timeControl, () => this.checkClock(game), times)
                : null,
            firstMoveDeadline: null,
            firstMoveTimeout: undefined,
            rematchOfferIndex: null,
            rematchGameId: null,
            messages: [],
            moveTimes: moves.map(({ time }) => time),
            saving: Promise.resolve(),
            lastActivityAt: Date.now(),
        };

        if (moves.length > 0 && !this.isOver(game)) game.clock?.start(board.getActivePlayerIndex());
        this.awaitFirstMove(game);
        this.games.set(game.id, game);

        return game;
    }

    private save(game: Game): Promise<void> {
        if (game.players.every((player) => !player?.userId)) return Promise.resolve();

        game.saving = game.saving
            .then(() => this.repository.save(game))
            .then((updates) => {
                if (!updates) return;

                game.ratings = updates.map(({ value }) => value);
                game.ratingChanges = updates.map(({ change }) => change);
                this.broadcast(game, { event: "update", session: this.getSession(game) });
            })
            .catch((error) => logger.error({ err: error, gameId: game.id }, "Failed to save the game"));

        return game.saving;
    }

    private async checkClock(game: Game): Promise<void> {
        const flaggedIndex = game.clock?.getFlaggedIndex() ?? null;
        if (flaggedIndex === null || this.isOver(game)) return;

        const winner = this.getColor(1 - flaggedIndex);

        await this.finish(
            game,
            game.chess.hasMatingMaterial(winner) ? { state: "timeout", winner } : { state: "draw", reason: "timeout" },
        );
    }

    private async finish(game: Game, outcome: GameOutcome): Promise<void> {
        game.outcome = outcome;
        game.clock?.stop();
        this.awaitFirstMove(game);
        await this.setDrawOffer(game, null);
    }

    private awaitFirstMove(game: Game): void {
        clearTimeout(game.firstMoveTimeout);
        game.firstMoveDeadline = null;
        if (!game.isPublic || this.hasOpened(game) || this.isOver(game)) return;

        game.firstMoveDeadline = performance.now() + this.firstMoveLimit;
        game.firstMoveTimeout = setTimeout(() => this.finish(game, { state: "aborted" }), this.firstMoveLimit);
    }

    private async setDrawOffer(game: Game, playerIndex: number | null): Promise<void> {
        game.drawOfferIndex = playerIndex;
        game.lastActivityAt = Date.now();
        this.broadcast(game, { event: "update", session: this.getSession(game) });
        await this.save(game);
    }

    private start(
        variant: ChessVariant,
        timeControl: TimeControl | null,
        players: (Identity | null)[],
        isPublic: boolean = false,
    ): Game {
        const game: Game = {
            id: crypto.randomUUID(),
            variant,
            timeControl,
            chess: variant === ChessVariant.FischerRandom ? chess.fischerRandom() : chess.new(),
            players,
            clock: timeControl ? new GameClock(timeControl, () => this.checkClock(game)) : null,
            firstMoveDeadline: null,
            firstMoveTimeout: undefined,
            drawOfferIndex: null,
            rematchOfferIndex: null,
            rematchGameId: null,
            messages: [],
            outcome: null,
            isPublic,
            ratingCategory: null,
            ratings: [null, null],
            ratingChanges: [null, null],
            moveTimes: [],
            saving: Promise.resolve(),
            lastActivityAt: Date.now(),
        };

        this.awaitFirstMove(game);
        this.games.set(game.id, game);

        return game;
    }

    private hasStarted(game: Game): boolean {
        return !game.players.includes(null);
    }

    private hasOpened(game: Game): boolean {
        return game.moveTimes.length >= openingMoveCount;
    }

    private isOver(game: Game): boolean {
        return game.outcome !== null || game.chess.getStatus().state !== "ongoing";
    }

    private getColor(playerIndex: number): "w" | "b" {
        return playerIndex === 0 ? "w" : "b";
    }

    private pickPlayerIndex(side: SideChoice): number {
        if (side === "random") return randomInt(2);

        return side === "white" ? 0 : 1;
    }

    private toPlayer({ userId, guestId, username }: Identity): Identity {
        return userId === null ? { userId, guestId, username: null } : { userId, guestId: null, username };
    }

    private getPlayerIndex(game: Game, { userId, guestId }: Identity): number {
        return game.players.findIndex(
            (player) =>
                player !== null &&
                ((player.userId !== null && player.userId === userId) ||
                    (player.guestId !== null && player.guestId === guestId)),
        );
    }

    private serialize(game: Game, playerIndex: number | null): OnlineGame {
        return {
            gameId: game.id,
            playerIndex,
            state: this.getState(game),
            session: this.getSession(game),
            messages: playerIndex === null ? [] : game.messages,
        };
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
            hasStarted: this.hasStarted(game),
            isPublic: game.isPublic,
            isRated: game.ratingCategory !== null,
            players: game.players.map(
                (player, index) =>
                    player && {
                        username: player.username,
                        rating: game.ratings[index],
                        ratingChange: game.ratingChanges[index],
                    },
            ),
            drawOfferIndex: game.drawOfferIndex,
            rematchOfferIndex: game.rematchOfferIndex,
            rematchGameId: game.rematchGameId,
            outcome: game.outcome,
            clock: game.clock?.getState() ?? null,
            firstMoveTime:
                game.firstMoveDeadline === null
                    ? null
                    : Math.max(0, Math.round(game.firstMoveDeadline - performance.now())),
        };
    }
}
