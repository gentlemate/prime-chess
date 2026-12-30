import User from "#models/user";
import GameModel from "#models/game";
import { DateTime } from "luxon";
import db from "@adonisjs/lucid/services/db";
import type { RatingRepository } from "#services/rating_repository";
import type {
    ChessVariant,
    GameEnd,
    PlayedGame,
    PlayedGamePage,
    PlayedGameSort,
    PlayerStatistics,
    Profile,
    RatedGame,
    RatingPoint,
    SpeedCategory,
} from "@primechess/types";

const resultCount = 100;
const historySize = 31;
const activityWeeks = 53;

const opponentName =
    "(select lower(username) from users where id = case when white_user_id = :userId then black_user_id else white_user_id end)";
const expectedDuration = "(initial_time + 40 * coalesce(increment, 0))";

const sortExpressions: Record<PlayedGameSort, string> = {
    opponent: opponentName,
    result: "case when winner is null then 1 when (winner = 'w') = (white_user_id is not distinct from :userId) then 2 else 0 end",
    color: "case when white_user_id = :userId then 0 else 1 end",
    speed: expectedDuration,
    moves: "jsonb_array_length(moves)",
    rating: "case when white_user_id = :userId then white_rating_change else black_rating_change end",
    date: "ended_at",
};

export interface PlayedGameFilters {
    variant?: ChessVariant;
    opponent?: string;
    sort?: PlayedGameSort;
    direction?: "asc" | "desc";
}

export class PlayerRepository {
    private ratings: RatingRepository;

    constructor(ratings: RatingRepository) {
        this.ratings = ratings;
    }

    async findUser(username: string): Promise<User | null> {
        return User.query().whereRaw("lower(username) = ?", [username.toLowerCase()]).first();
    }

    async getProfile(user: User): Promise<Profile> {
        const [ratings, bullet, blitz, rapid, classical, results, activity] = await Promise.all([
            this.ratings.findAll(user),
            this.getRatingHistory(user.id, "bullet"),
            this.getRatingHistory(user.id, "blitz"),
            this.getRatingHistory(user.id, "rapid"),
            this.getRatingHistory(user.id, "classical"),
            this.getResults(user.id),
            this.getActivity(user.id),
        ]);

        return {
            username: user.username,
            createdAt: user.createdAt.toISO()!,
            ratings,
            ratingHistory: { bullet, blitz, rapid, classical },
            results,
            activity,
        };
    }

    async getGames(
        userId: number,
        page: number,
        perPage: number,
        { variant, opponent, sort = "date", direction = "desc" }: PlayedGameFilters = {},
    ): Promise<PlayedGamePage> {
        const games = await this.queryGames(userId)
            .if(variant !== undefined, (query) => query.where("variant", variant!))
            .if(opponent, (query) =>
                query.whereRaw(`strpos(${opponentName}, :opponent) > 0`, {
                    userId,
                    opponent: opponent!.toLowerCase(),
                }),
            )
            .select("*")
            .select(db.raw("jsonb_array_length(moves) as move_count"))
            .preload("whiteUser")
            .preload("blackUser")
            .orderByRaw(`${sortExpressions[sort]} ${direction} nulls last`, { userId })
            .orderBy("endedAt", "desc")
            .orderBy("id")
            .paginate(page, perPage);

        return { games: games.all().map((game) => this.serialize(game, userId)), total: games.total };
    }

    async getStatistics(userId: number): Promise<PlayerStatistics> {
        const games = await this.queryGames(userId)
            .select("endedAt", "whiteUserId", "winner", "ratingCategory", "whiteRating", "blackRating", "opening")
            .select("whiteRatingChange", "blackRatingChange")
            .whereNotNull("ratingCategory")
            .whereNotNull("whiteRatingChange")
            .orderBy("endedAt")
            .orderBy("id");
        const statistics: PlayerStatistics = {
            games: { bullet: [], blitz: [], rapid: [], classical: [] },
            loadedAt: DateTime.utc().toISO(),
        };

        for (const game of games) {
            statistics.games[game.ratingCategory!].push(this.serializeRatedGame(game, userId));
        }

        return statistics;
    }

    private async getResults(userId: number): Promise<Profile["results"]> {
        const games = await this.queryGames(userId)
            .select("status", "winner", "whiteUserId")
            .orderBy("endedAt", "desc")
            .limit(resultCount);
        const wonGames = games.filter(({ winner, whiteUserId }) => winner === (whiteUserId === userId ? "w" : "b"));
        const drawnGames = games.filter(({ status }) => status === "draw");

        return {
            won: wonGames.length,
            drawn: drawnGames.length,
            lost: games.length - wonGames.length - drawnGames.length,
        };
    }

    private async getActivity(userId: number): Promise<Profile["activity"]> {
        const days: { date: string; count: string }[] = await this.queryGames(userId)
            .where(
                "endedAt",
                ">=",
                DateTime.utc()
                    .startOf("week")
                    .minus({ weeks: activityWeeks - 1 })
                    .toSQL()!,
            )
            .select(db.raw("to_char(ended_at at time zone 'UTC', 'YYYY-MM-DD') as date"), db.raw("count(*) as count"))
            .groupBy("date")
            .orderBy("date")
            .pojo();

        return days.map(({ date, count }) => ({ date, count: Number(count) }));
    }

    private async getRatingHistory(userId: number, category: SpeedCategory): Promise<RatingPoint[]> {
        const games = await this.queryGames(userId)
            .select("id", "endedAt", "whiteUserId", "whiteRating", "blackRating")
            .select("whiteRatingChange", "blackRatingChange")
            .where("ratingCategory", category)
            .whereNotNull("whiteRatingChange")
            .orderBy("endedAt", "desc")
            .limit(historySize);

        return games.reverse().map((game) => ({
            gameId: game.id,
            value:
                game.whiteUserId === userId
                    ? game.whiteRating! + game.whiteRatingChange!
                    : game.blackRating! + game.blackRatingChange!,
            endedAt: game.endedAt!.toISO()!,
        }));
    }

    private queryGames(userId: number) {
        return GameModel.query()
            .where((query) => query.where("whiteUserId", userId).orWhere("blackUserId", userId))
            .whereNotNull("endedAt")
            .whereRaw("jsonb_array_length(moves) >= 2");
    }

    private serializeRatedGame(game: GameModel, userId: number): RatedGame {
        const isWhite = game.whiteUserId === userId;
        const ratingChange = isWhite ? game.whiteRatingChange! : game.blackRatingChange!;

        return {
            playerIndex: isWhite ? 0 : 1,
            result: game.winner === null ? "drawn" : game.winner === (isWhite ? "w" : "b") ? "won" : "lost",
            rating: (isWhite ? game.whiteRating! : game.blackRating!) + ratingChange,
            ratingChange,
            opening: game.opening?.name.split(":")[0] ?? null,
            endedAt: game.endedAt!.toISO()!,
        };
    }

    private serialize(game: GameModel, userId: number): PlayedGame {
        return {
            id: game.id,
            variant: game.variant,
            timeControl:
                game.initialTime === null ? null : { initial: game.initialTime, increment: game.increment ?? 0 },
            playerIndex: game.whiteUserId === userId ? 0 : 1,
            players: game.getPlayers(),
            end: (game.status === "draw"
                ? { state: game.status, reason: game.drawReason }
                : { state: game.status, winner: game.winner }) as GameEnd,
            moveCount: Math.ceil(game.$extras.move_count / 2),
            endedAt: game.endedAt!.toISO()!,
        };
    }
}
