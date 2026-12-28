import User from "#models/user";
import GameModel from "#models/game";
import { DateTime } from "luxon";
import { randomUUID } from "node:crypto";
import type { StoredMove } from "../types/game.js";
import type { FinishedGame } from "#services/lichess";
import { ratingPeriod } from "#services/rating_repository";
import type { TransactionClientContract } from "@adonisjs/lucid/types/database";
import { ChessVariant, speedCategories, type GameEnd, type SpeedCategory, type TimeControl } from "@primechess/types";
import { defaultVolatility, inflateDeviation, updateRating, type GlickoRating } from "#services/glicko";

interface DemoSession {
    category: SpeedCategory;
    startedAt: DateTime;
    gameCount: number;
}

interface RatedMoment extends GlickoRating {
    reachedAt: number;
}

interface DemoPlayer {
    user: User;
    history: Record<SpeedCategory, RatedMoment[]>;
    levelOffsets: Record<SpeedCategory, number>;
    yearlyGain: number;
    isSettled: boolean;
}

interface SpeedPlan {
    weight: number;
    longestSession: number;
    timeControls: TimeControl[];
}

export const demoEmailDomain = "@demo.invalid";

const initialFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const yearDays = 365;
const startingDeviation = 110;
const settledDeviation = 60;
const accountGameCount = 100;

const speedPlans: Record<SpeedCategory, SpeedPlan> = {
    bullet: {
        weight: 16,
        longestSession: 8,
        timeControls: [
            { initial: 60, increment: 0 },
            { initial: 120, increment: 1 },
        ],
    },
    blitz: {
        weight: 32,
        longestSession: 7,
        timeControls: [
            { initial: 180, increment: 0 },
            { initial: 180, increment: 2 },
            { initial: 300, increment: 0 },
        ],
    },
    rapid: {
        weight: 23,
        longestSession: 4,
        timeControls: [
            { initial: 600, increment: 0 },
            { initial: 900, increment: 10 },
        ],
    },
    classical: {
        weight: 29,
        longestSession: 1,
        timeControls: [
            { initial: 2700, increment: 30 },
            { initial: 3600, increment: 30 },
        ],
    },
};

const between = (low: number, high: number): number => low + Math.random() * (high - low);

const spread = (deviation: number): number =>
    deviation * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

const pick = <T>(items: readonly T[], getWeight: (item: T) => number = () => 1): T => {
    let threshold: number = Math.random() * items.reduce((sum, item) => sum + getWeight(item), 0);

    return items.find((item) => (threshold -= getWeight(item)) <= 0) ?? items[0];
};

const forEachSpeed = <T>(create: (category: SpeedCategory) => T): Record<SpeedCategory, T> => ({
    bullet: create("bullet"),
    blitz: create("blitz"),
    rapid: create("rapid"),
    classical: create("classical"),
});

export class DemoGames {
    async fillAccount(user: User, client: TransactionClientContract): Promise<void> {
        const users = await User.query({ client }).whereLike("email", `%${demoEmailDomain}`).orderBy("id").forUpdate();
        if (users.length === 0) return;

        const account = this.createPlayer(user, between(80, 260));
        const opponents = await this.loadSettledPlayers(users, client);

        await this.play(
            await this.pickPlayedGames(users, client),
            (category, date) => [account, this.pickOpponent(account, opponents, category, date)],
            [account, ...opponents],
            client,
        );
    }

    async fillDemoPlayers(users: User[], games: FinishedGame[], client: TransactionClientContract): Promise<void> {
        const players = users.map((user) => this.createPlayer(user, between(-60, 120)));

        await this.play(
            games,
            (category, date) => {
                const player = pick(players);
                const opponents = players.filter((candidate) => candidate !== player);

                return [player, this.pickOpponent(player, opponents, category, date)];
            },
            players,
            client,
        );
    }

    private async play(
        games: FinishedGame[],
        pair: (category: SpeedCategory, date: DateTime) => [DemoPlayer, DemoPlayer],
        players: DemoPlayer[],
        client: TransactionClientContract,
    ): Promise<void> {
        const sessions = this.planSessions(games.length);
        const remainingGames = [...games];
        const rows: object[] = [];

        for (const { category, startedAt, gameCount } of sessions) {
            const timeControl = pick(speedPlans[category].timeControls);
            let date = startedAt;

            for (let index = 0; index < gameCount; index++) {
                const [player, opponent] = pair(category, date);
                const { opening, end, ...game } = remainingGames.pop()!;
                const winner = "winner" in end ? end.winner : null;
                const sides = this.assignSides(player, opponent, winner, category, date);
                const { moves, times, duration } = this.addTimes(game.moves, end, timeControl);
                const endedAt = date.plus({ milliseconds: duration });
                const ratings = this.rate(sides, winner, category, date, endedAt);

                rows.push({
                    id: randomUUID(),
                    variant: ChessVariant.Standard,
                    initial_fen: initialFen,
                    moves: JSON.stringify(moves),
                    opening: opening && JSON.stringify(opening),
                    initial_time: timeControl.initial,
                    increment: timeControl.increment,
                    white_user_id: sides[0].user.id,
                    black_user_id: sides[1].user.id,
                    white_time: times[0],
                    black_time: times[1],
                    status: end.state,
                    winner,
                    draw_reason: "reason" in end ? end.reason : null,
                    is_public: true,
                    rating_category: category,
                    white_rating: ratings[0].value,
                    black_rating: ratings[1].value,
                    white_rating_change: ratings[0].change,
                    black_rating_change: ratings[1].change,
                    created_at: date.toJSDate(),
                    updated_at: endedAt.toJSDate(),
                    started_at: date.toJSDate(),
                    ended_at: endedAt.toJSDate(),
                });

                date = endedAt.plus({ seconds: between(30, 180) });
            }
        }

        await client.table("games").multiInsert(rows);
        await this.saveRatings(players, client);
        await this.backdate(players, sessions[0].startedAt, client);
    }

    private planSessions(gameCount: number): DemoSession[] {
        const today = DateTime.utc().startOf("day");
        const days = new Set<number>([1, 3]);
        const sessions: DemoSession[] = [];

        for (let plannedCount = 0; plannedCount < gameCount;) {
            const category = pick(speedCategories, (candidate) => speedPlans[candidate].weight);
            const length = Math.ceil(Math.random() * speedPlans[category].longestSession);
            while (days.size <= sessions.length) days.add(Math.ceil(yearDays * Math.random() ** 1.4) || 1);

            sessions.push({
                category,
                startedAt: today.minus({ days: [...days][sessions.length] }).plus({ hours: between(13, 18) }),
                gameCount: Math.min(length, gameCount - plannedCount),
            });
            plannedCount += length;
        }

        return sessions.sort((first, second) => first.startedAt.toMillis() - second.startedAt.toMillis());
    }

    private pickOpponent(
        player: DemoPlayer,
        opponents: DemoPlayer[],
        category: SpeedCategory,
        date: DateTime,
    ): DemoPlayer {
        const level = this.getLevel(player, category, date);

        return pick(opponents, (opponent) =>
            Math.exp(-(((this.getLevel(opponent, category, date) - level) / 160) ** 2)),
        );
    }

    private async pickPlayedGames(users: User[], client: TransactionClientContract): Promise<FinishedGame[]> {
        const ids = users.map(({ id }) => id);
        const games = await GameModel.query({ client })
            .whereIn("whiteUserId", ids)
            .whereIn("blackUserId", ids)
            .whereNotNull("endedAt")
            .orderByRaw("random()")
            .limit(accountGameCount);

        return games.map(({ moves, opening, status, winner, drawReason }) => ({
            moves,
            opening,
            end: (winner ? { state: status, winner } : { state: status, reason: drawReason }) as GameEnd,
        }));
    }

    private assignSides(
        player: DemoPlayer,
        opponent: DemoPlayer,
        winner: "w" | "b" | null,
        category: SpeedCategory,
        date: DateTime,
    ): DemoPlayer[] {
        const levelGap = this.getLevel(opponent, category, date) - this.getLevel(player, category, date);
        const isWon = Math.random() < 1 / (1 + 10 ** (levelGap / 400));
        const isWhite = winner === null ? Math.random() < 0.5 : (winner === "w") === isWon;

        return isWhite ? [player, opponent] : [opponent, player];
    }

    private addTimes(
        moves: FinishedGame["moves"],
        end: GameEnd,
        timeControl: TimeControl,
    ): { moves: StoredMove[]; times: number[]; duration: number } {
        const initial = timeControl.initial * 1000;
        const increment = timeControl.increment * 1000;
        const isTimeout = end.state === "timeout" || (end.state === "draw" && end.reason === "timeout");
        const loserIndex = end.state === "draw" ? moves.length % 2 : Number(end.winner === "w");
        const times = [initial, initial];
        const averageThinkingTimes = times.map((_, index) => {
            const share = isTimeout && index === loserIndex ? 1 : between(0.35, 0.7);

            return (share * (initial + (increment * moves.length) / 2)) / (moves.length / 2);
        });
        let duration = 0;

        const think = (index: number, halfmoveIndex: number): void => {
            const pace = (halfmoveIndex < 12 ? 0.4 : 1.1) * Math.exp(spread(0.6));
            const thinkingTime = Math.min(times[index] * 0.25, Math.max(300, averageThinkingTimes[index] * pace));

            times[index] = Math.round(times[index] - thinkingTime);
            duration += thinkingTime;
        };

        const storedMoves = moves.map((move, halfmoveIndex) => {
            const index = halfmoveIndex % 2;

            if (halfmoveIndex > 0) {
                think(index, halfmoveIndex);
                times[index] += increment;
            }

            return { ...move, time: times[index] };
        });

        if (isTimeout) {
            duration += times[loserIndex];
            times[loserIndex] = 0;
        } else if (end.state === "resignation") {
            think(loserIndex, moves.length);
        }

        return { moves: storedMoves, times, duration };
    }

    private rate(
        players: DemoPlayer[],
        winner: "w" | "b" | null,
        category: SpeedCategory,
        date: DateTime,
        endedAt: DateTime,
    ): { value: number; change: number }[] {
        const current = players.map((player) => this.getRating(player, category, date));
        const whiteScore = winner === null ? 0.5 : winner === "w" ? 1 : 0;

        return players.map(({ history, isSettled }, index) => {
            const score = index === 0 ? whiteScore : 1 - whiteScore;
            const updated = updateRating(current[index], [{ opponent: current[1 - index], score }]);
            const value = Math.round(current[index].value);
            if (!isSettled) history[category].push({ ...updated, reachedAt: endedAt.toMillis() });

            return { value, change: Math.round(updated.value) - value };
        });
    }

    private getRating({ user, history }: DemoPlayer, category: SpeedCategory, date: DateTime): GlickoRating {
        const latest = history[category].findLast(({ reachedAt }) => reachedAt <= date.toMillis());
        if (!latest) return { value: user.startingRating, deviation: startingDeviation, volatility: defaultVolatility };

        const idleDays = (date.toMillis() - latest.reachedAt) / 86_400_000;

        return { ...latest, deviation: inflateDeviation(latest, idleDays / ratingPeriod) };
    }

    private getLevel({ user, levelOffsets, yearlyGain }: DemoPlayer, category: SpeedCategory, date: DateTime): number {
        const elapsedYear = 1 + date.diffNow("days").days / yearDays;

        return user.startingRating + levelOffsets[category] + yearlyGain * elapsedYear;
    }

    private createPlayer(user: User, yearlyGain: number, isSettled: boolean = false): DemoPlayer {
        return {
            user,
            yearlyGain,
            isSettled,
            history: forEachSpeed(() => []),
            levelOffsets: forEachSpeed(() => (isSettled ? 0 : spread(40))),
        };
    }

    private async loadSettledPlayers(users: User[], client: TransactionClientContract): Promise<DemoPlayer[]> {
        const players = new Map(users.map((user) => [user.id, this.createPlayer(user, 0, true)]));
        const ids = [...players.keys()];
        const games = await client
            .from("games")
            .select("white_user_id", "black_user_id", "white_rating", "black_rating")
            .select("white_rating_change", "black_rating_change", "rating_category", "ended_at")
            .whereIn("white_user_id", ids)
            .whereIn("black_user_id", ids)
            .whereNotNull("white_rating_change")
            .orderBy("ended_at");

        for (const game of games) {
            for (const side of ["white", "black"]) {
                players.get(game[`${side}_user_id`])!.history[game.rating_category as SpeedCategory].push({
                    value: game[`${side}_rating`] + game[`${side}_rating_change`],
                    deviation: settledDeviation,
                    volatility: defaultVolatility,
                    reachedAt: game.ended_at.getTime(),
                });
            }
        }

        return [...players.values()];
    }

    private async saveRatings(players: DemoPlayer[], client: TransactionClientContract): Promise<void> {
        const rows = players
            .filter(({ isSettled }) => !isSettled)
            .flatMap(({ user, history }) =>
                speedCategories
                    .filter((category) => history[category].length > 0)
                    .map((category) => {
                        const { value, deviation, volatility, reachedAt } = history[category].at(-1)!;

                        return {
                            user_id: user.id,
                            category,
                            value,
                            deviation,
                            volatility,
                            game_count: history[category].length,
                            created_at: new Date(history[category][0].reachedAt),
                            updated_at: new Date(reachedAt),
                        };
                    }),
            );

        await client.table("ratings").multiInsert(rows);
        await client.rawQuery(
            `update ratings set game_count = (
                select count(*) from games
                where rating_category = ratings.category
                    and white_rating_change is not null
                    and (white_user_id = ratings.user_id or black_user_id = ratings.user_id)
            ) where user_id = any(?)`,
            [players.filter(({ isSettled }) => isSettled).map(({ user }) => user.id)],
        );
    }

    private async backdate(players: DemoPlayer[], date: DateTime, client: TransactionClientContract): Promise<void> {
        const ids = players.filter(({ isSettled }) => !isSettled).map(({ user }) => user.id);

        await User.query({ client })
            .whereIn("id", ids)
            .update({ createdAt: date.minus({ minutes: 10 }) });
    }
}

const demo = new DemoGames();

export default demo;
