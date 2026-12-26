import { getSpeedCategory, type MatchRequest, type OpenGame, type SpeedCategory } from "@primechess/types";
import type { Identity } from "../types/game.js";

export interface Seeker {
    id: string;
    identity: Identity;
    request: MatchRequest;
}

interface QueuedSeeker extends Seeker {
    openGameId: string;
    rating: number | null;
}

interface MatchmakingOptions {
    findRating: (userId: number, category: SpeedCategory) => Promise<number>;
    createGame: (players: [Identity, Identity], request: MatchRequest) => Promise<string>;
    notify: (seekerId: string, gameId: string) => void;
    onChange?: () => void;
}

export class Matchmaking {
    private seekers = new Map<string, QueuedSeeker | null>();
    private options: MatchmakingOptions;

    constructor(options: MatchmakingOptions) {
        this.options = options;
    }

    async search(seeker: Seeker): Promise<void> {
        const { id, identity, request } = seeker;

        this.cancel(id);
        this.seekers.set(id, null);
        const rating = await this.findRating(seeker);
        if (!this.seekers.has(id)) return;

        const queued: QueuedSeeker = { ...seeker, openGameId: crypto.randomUUID(), rating };
        const opponent = [...this.seekers.values()].find(
            (candidate): candidate is QueuedSeeker => candidate !== null && this.canPlay(queued, candidate),
        );

        if (!opponent) {
            this.seekers.set(id, queued);
            this.options.onChange?.();
            return;
        }

        this.cancel(id);
        this.cancel(opponent.id);
        const gameId = await this.options.createGame([opponent.identity, identity], request);
        [opponent.id, id].forEach((seekerId) => this.options.notify(seekerId, gameId));
    }

    async join(openGameId: string, id: string, identity: Identity): Promise<string | null> {
        const seeker = this.findOpenGame(openGameId);
        if (!seeker || (seeker.request.isRated && identity.userId === null)) return null;

        const request: MatchRequest = { ...seeker.request, ratingRange: null };
        const rating = await this.findRating({ id, identity, request });
        const isStillOpen = this.findOpenGame(openGameId) === seeker;
        if (!isStillOpen || !this.canPlay(seeker, { id, identity, request, openGameId, rating })) return null;

        this.cancel(id);
        this.cancel(seeker.id);
        const gameId = await this.options.createGame([seeker.identity, identity], request);
        this.options.notify(seeker.id, gameId);

        return gameId;
    }

    cancel(seekerId: string): void {
        const seeker = this.seekers.get(seekerId);
        this.seekers.delete(seekerId);
        if (seeker) this.options.onChange?.();
    }

    getOpenGames(viewer: Identity | null = null): OpenGame[] {
        return [...this.seekers.values()]
            .filter((seeker) => seeker !== null)
            .filter(({ identity }) => viewer === null || !this.isSamePlayer(identity, viewer))
            .map(({ openGameId, identity, rating, request }) => ({
                id: openGameId,
                username: identity.username,
                rating,
                ...request,
            }));
    }

    private findOpenGame(openGameId: string): QueuedSeeker | undefined {
        return [...this.seekers.values()]
            .filter((seeker) => seeker !== null)
            .find((seeker) => seeker.openGameId === openGameId);
    }

    private async findRating({ identity, request }: Seeker): Promise<number | null> {
        if (identity.userId === null) return null;

        return this.options.findRating(identity.userId, getSpeedCategory(request.timeControl));
    }

    private canPlay(first: QueuedSeeker, second: QueuedSeeker): boolean {
        return (
            !this.isSamePlayer(first.identity, second.identity) &&
            first.request.isRated === second.request.isRated &&
            first.request.variant === second.request.variant &&
            first.request.timeControl.initial === second.request.timeControl.initial &&
            first.request.timeControl.increment === second.request.timeControl.increment &&
            this.accepts(first, second) &&
            this.accepts(second, first)
        );
    }

    private accepts({ request, rating }: QueuedSeeker, opponent: QueuedSeeker): boolean {
        if (request.ratingRange === null || rating === null) return true;

        return opponent.rating !== null && Math.abs(opponent.rating - rating) <= request.ratingRange;
    }

    private isSamePlayer(first: Identity, second: Identity): boolean {
        return first.userId === null
            ? second.userId === null && first.guestId === second.guestId
            : first.userId === second.userId;
    }
}
