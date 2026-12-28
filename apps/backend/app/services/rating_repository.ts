import User from "#models/user";
import { DateTime } from "luxon";
import Rating from "#models/rating";
import type { TransactionClientContract } from "@adonisjs/lucid/types/database";
import type { PlayerRating, RankedPlayer, SpeedCategory } from "@primechess/types";
import { defaultVolatility, inflateDeviation, maxDeviation, updateRating } from "#services/glicko";

export const ratingPeriod = 5;
const provisionalDeviation = 110;
const rankingSize = 100;

export interface RatingUpdate {
    value: number;
    change: number;
}

export class RatingRepository {
    async findValue(userId: number, category: SpeedCategory): Promise<number> {
        const rating = await Rating.query().where({ userId, category }).first();
        if (rating) return Math.round(rating.value);

        const user = await User.findOrFail(userId);

        return user.startingRating;
    }

    async findAll({ id, startingRating }: User): Promise<Record<SpeedCategory, PlayerRating>> {
        const ratings = await Rating.query().where("userId", id);
        const serialize = (category: SpeedCategory): PlayerRating => {
            const rating = ratings.find((candidate) => candidate.category === category);

            return rating ? this.serialize(rating) : { value: startingRating, isProvisional: true, gameCount: 0 };
        };

        return {
            bullet: serialize("bullet"),
            blitz: serialize("blitz"),
            rapid: serialize("rapid"),
            classical: serialize("classical"),
        };
    }

    async getRanking(category: SpeedCategory): Promise<RankedPlayer[]> {
        const ratings = await Rating.query()
            .where("category", category)
            .where("gameCount", ">", 0)
            .preload("user")
            .orderBy("value", "desc")
            .orderBy("id")
            .limit(rankingSize);

        return ratings.map((rating) => ({ username: rating.user.username, ...this.serialize(rating) }));
    }

    async applyResult(
        userIds: [number, number],
        category: SpeedCategory,
        whiteScore: number,
        client: TransactionClientContract,
    ): Promise<[RatingUpdate, RatingUpdate]> {
        const ratings = await this.lock(userIds, category, client);
        const current = ratings.map((rating) => ({
            value: rating.value,
            deviation: inflateDeviation(rating, DateTime.now().diff(rating.updatedAt, "days").days / ratingPeriod),
            volatility: rating.volatility,
        }));

        const update = async (index: number, score: number): Promise<RatingUpdate> => {
            const rating = ratings[index];
            const previousValue = Math.round(rating.value);
            const updated = updateRating(current[index], [{ opponent: current[1 - index], score }]);
            await rating.merge({ ...updated, gameCount: rating.gameCount + 1 }).save();

            return { value: previousValue, change: Math.round(updated.value) - previousValue };
        };

        return [await update(0, whiteScore), await update(1, 1 - whiteScore)];
    }

    private async lock(
        userIds: [number, number],
        category: SpeedCategory,
        client: TransactionClientContract,
    ): Promise<Rating[]> {
        const users = await User.query({ client }).whereIn("id", userIds).orderBy("id").forUpdate();
        const ratings = await Rating.query({ client }).whereIn("userId", userIds).where("category", category);

        return userIds.map((userId) => {
            const existing = ratings.find((rating) => rating.userId === userId);
            if (existing) return existing;

            const rating = new Rating().merge({
                userId,
                category,
                value: users.find(({ id }) => id === userId)!.startingRating,
                deviation: maxDeviation,
                volatility: defaultVolatility,
                gameCount: 0,
                updatedAt: DateTime.now(),
            });

            return rating.useTransaction(client);
        });
    }

    private serialize({ value, deviation, gameCount }: Rating): PlayerRating {
        return { value: Math.round(value), isProvisional: deviation > provisionalDeviation, gameCount };
    }
}
