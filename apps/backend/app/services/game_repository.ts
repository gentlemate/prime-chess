import vine from "@vinejs/vine";
import { DateTime } from "luxon";
import GameModel from "#models/game";
import db from "@adonisjs/lucid/services/db";
import { getOpening } from "@primechess/chess-lib/openings";
import {
    ChessVariant,
    openingMoveCount,
    type GameOutcome,
    type SavedGame,
    type SpeedCategory,
    type TimeControl,
} from "@primechess/types";
import type { RatingRepository, RatingUpdate } from "#services/rating_repository";
import type { Game, Identity, StoredGame } from "../types/game.js";
import type { TransactionClientContract } from "@adonisjs/lucid/types/database";

export class GameRepository {
    private ratings: RatingRepository;

    constructor(ratings: RatingRepository) {
        this.ratings = ratings;
    }

    findRating(userId: number, category: SpeedCategory): Promise<number> {
        return this.ratings.findValue(userId, category);
    }

    async findFinished(gameId: string): Promise<SavedGame | null> {
        const record = await this.findRecord(gameId);
        if (!record?.endedAt) return null;

        return {
            id: record.id,
            players: record.getPlayers(),
            state: {
                variant: record.variant,
                initialFen: record.initialFen,
                moves: record.moves.map(({ from, to, promotion }) => ({ from, to, promotion })),
                timeControl: this.getTimeControl(record),
                outcome: this.getOutcome(record),
            },
            moveTimes: record.moves.map(({ time }) => time),
            finalTimes: this.getTimes(record),
            endedAt: record.endedAt.toISO()!,
        };
    }

    async find(gameId: string): Promise<StoredGame | null> {
        const record = await this.findRecord(gameId);
        if (!record) return null;

        const players: Identity[] = [
            { userId: record.whiteUserId, guestId: record.whiteGuestId, username: record.whiteUser?.username ?? null },
            { userId: record.blackUserId, guestId: record.blackGuestId, username: record.blackUser?.username ?? null },
        ];

        return {
            id: record.id,
            variant: record.variant,
            timeControl: this.getTimeControl(record),
            initialFen: record.initialFen,
            moves: record.moves,
            players: record.startedAt
                ? players
                : players.map((player) => (player.userId === null && player.guestId === null ? null : player)),
            times: this.getTimes(record),
            drawOfferIndex: record.drawOfferIndex,
            outcome: this.getOutcome(record),
            isPublic: record.isPublic,
            ratingCategory: record.ratingCategory,
            ratings: [record.whiteRating, record.blackRating],
            ratingChanges: [record.whiteRatingChange, record.blackRatingChange],
        };
    }

    async save(game: Game): Promise<RatingUpdate[] | null> {
        return db.transaction((client) => this.saveWith(game, client));
    }

    private async saveWith(game: Game, client: TransactionClientContract): Promise<RatingUpdate[] | null> {
        const history = game.chess.getHistory();
        const status = game.outcome ?? game.chess.getStatus();
        const times = game.clock?.getState().times ?? null;
        const [white, black] = game.players;

        const record = await GameModel.firstOrNew({ id: game.id }, {}, { client });
        const isEnding = !record.endedAt && status.state !== "ongoing";

        record.merge({
            variant: game.variant,
            initialFen: history[0].fen,
            moves: history.slice(1).map(({ move }, index) => ({
                from: move!.fromSquare,
                to: move!.toSquare,
                promotion: move!.promotion,
                algebraic: move!.algebraic ?? "",
                time: game.moveTimes[index] ?? null,
            })),
            opening: game.variant === ChessVariant.Standard ? getOpening(history) : null,
            initialTime: game.timeControl?.initial ?? null,
            increment: game.timeControl?.increment ?? null,
            whiteUserId: white?.userId ?? null,
            whiteGuestId: white?.guestId ?? null,
            blackUserId: black?.userId ?? null,
            blackGuestId: black?.guestId ?? null,
            whiteTime: times?.[0] ?? null,
            blackTime: times?.[1] ?? null,
            drawOfferIndex: game.drawOfferIndex,
            status: status.state,
            winner: "winner" in status ? status.winner : null,
            drawReason: "reason" in status ? status.reason : null,
            isPublic: game.isPublic,
            ratingCategory: game.ratingCategory,
            whiteRating: record.whiteRating ?? game.ratings[0],
            blackRating: record.blackRating ?? game.ratings[1],
            startedAt: record.startedAt ?? (white && black ? DateTime.now() : null),
            endedAt: record.endedAt ?? (status.state === "ongoing" ? null : DateTime.now()),
        });

        const updates = isEnding ? await this.rate(game, record, client) : null;

        if (updates) {
            record.merge({
                whiteRating: updates[0].value,
                blackRating: updates[1].value,
                whiteRatingChange: updates[0].change,
                blackRatingChange: updates[1].change,
            });
        }

        await record.save();

        return updates;
    }

    private async rate(
        { ratingCategory }: Game,
        { moves, winner, whiteUserId, blackUserId }: GameModel,
        client: TransactionClientContract,
    ): Promise<RatingUpdate[] | null> {
        if (!ratingCategory || moves.length < openingMoveCount || whiteUserId === null || blackUserId === null)
            return null;

        const whiteScore = winner === null ? 0.5 : winner === "w" ? 1 : 0;

        return this.ratings.applyResult([whiteUserId, blackUserId], ratingCategory, whiteScore, client);
    }

    private async findRecord(gameId: string): Promise<GameModel | null> {
        if (!vine.helpers.isUUID(gameId)) return null;

        return GameModel.query().where("id", gameId).preload("whiteUser").preload("blackUser").first();
    }

    private getTimeControl({ initialTime, increment }: GameModel): TimeControl | null {
        return initialTime === null ? null : { initial: initialTime, increment: increment ?? 0 };
    }

    private getTimes({ whiteTime, blackTime }: GameModel): number[] | null {
        return whiteTime === null || blackTime === null ? null : [whiteTime, blackTime];
    }

    async deleteUnjoined(before: Date): Promise<void> {
        await GameModel.query().whereNull("startedAt").where("createdAt", "<", before).delete();
    }

    async abortUnplayed(before: Date, activeGameIds: string[]): Promise<void> {
        await GameModel.query()
            .where("isPublic", true)
            .whereNull("endedAt")
            .where("startedAt", "<", before)
            .whereRaw("jsonb_array_length(moves) < ?", [openingMoveCount])
            .whereNotIn("id", activeGameIds)
            .update({ status: "aborted", endedAt: DateTime.now().toSQL() });
    }

    private getOutcome({ status, winner, drawReason }: GameModel): GameOutcome | null {
        if (status === "aborted") return { state: status };
        if ((status === "resignation" || status === "timeout") && winner) return { state: status, winner };
        if (status === "draw" && (drawReason === "agreement" || drawReason === "timeout")) {
            return { state: "draw", reason: drawReason };
        }

        return null;
    }
}
