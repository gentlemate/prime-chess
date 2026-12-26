import type { MatchRequest, OpenGame } from "@primechess/types";
import type { Identity } from "../types/game.js";

export interface Seeker {
    id: string;
    identity: Identity;
    request: MatchRequest;
}

interface QueuedSeeker extends Seeker {
    openGameId: string;
}

interface MatchmakingOptions {
    createGame: (players: [Identity, Identity], request: MatchRequest) => Promise<string>;
    notify: (seekerId: string, gameId: string) => void;
    onChange?: () => void;
}

export class Matchmaking {
    private seekers = new Map<string, QueuedSeeker>();
    private options: MatchmakingOptions;

    constructor(options: MatchmakingOptions) {
        this.options = options;
    }

    async search(seeker: Seeker): Promise<void> {
        const { id, identity, request } = seeker;

        this.cancel(id);
        const queued: QueuedSeeker = { ...seeker, openGameId: crypto.randomUUID() };
        const opponent = [...this.seekers.values()].find((candidate) => this.canPlay(queued, candidate));

        if (!opponent) {
            this.seekers.set(id, queued);
            this.options.onChange?.();
            return;
        }

        this.cancel(opponent.id);
        const gameId = await this.options.createGame([opponent.identity, identity], request);
        [opponent.id, id].forEach((seekerId) => this.options.notify(seekerId, gameId));
    }

    async join(openGameId: string, id: string, identity: Identity): Promise<string | null> {
        const seeker = this.findOpenGame(openGameId);
        if (!seeker || !this.canPlay(seeker, { ...seeker, id, identity })) return null;

        this.cancel(id);
        this.cancel(seeker.id);
        const gameId = await this.options.createGame([seeker.identity, identity], seeker.request);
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
            .filter(({ identity }) => viewer === null || !this.isSamePlayer(identity, viewer))
            .map(({ openGameId, identity, request }) => ({
                id: openGameId,
                username: identity.username,
                ...request,
            }));
    }

    private findOpenGame(openGameId: string): QueuedSeeker | undefined {
        return [...this.seekers.values()].find((seeker) => seeker.openGameId === openGameId);
    }

    private canPlay(first: QueuedSeeker, second: QueuedSeeker): boolean {
        return (
            !this.isSamePlayer(first.identity, second.identity) &&
            first.request.variant === second.request.variant &&
            first.request.timeControl.initial === second.request.timeControl.initial &&
            first.request.timeControl.increment === second.request.timeControl.increment
        );
    }

    private isSamePlayer(first: Identity, second: Identity): boolean {
        return first.userId === null
            ? second.userId === null && first.guestId === second.guestId
            : first.userId === second.userId;
    }
}
