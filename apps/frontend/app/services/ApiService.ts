import { Transmit } from "@adonisjs/transmit-client";
import { ChessVariant, type GameSession, type GameState, type Move, type TimeControl } from "@primechess/types";

interface OnlineGame {
    gameId: string;
    playerIndex: number;
    state: GameState;
    session: GameSession;
}

export class ApiService {
    private static uid: string | null = null;
    private static transmit: Transmit | null = null;

    private static getOrCreateUID(): string {
        if (this.uid) return this.uid;

        let uid: string | null = localStorage.getItem("transmit_uid");
        if (uid) {
            this.uid = uid;
            return uid;
        }

        this.uid = crypto.randomUUID();
        localStorage.setItem("transmit_uid", this.uid);
        return this.uid;
    }

    private static getHeaders(): HeadersInit {
        return {
            "Content-Type": "application/json",
            "x-uid": this.getOrCreateUID(),
        };
    }

    static async createGame(
        variant: ChessVariant = ChessVariant.Standard,
        timeControl: TimeControl | null = null,
    ): Promise<OnlineGame> {
        const { $apiBaseUrl } = useNuxtApp();
        const response = await fetch(`${$apiBaseUrl}/games/create`, {
            method: "POST",
            headers: this.getHeaders(),
            body: JSON.stringify({ variant, timeControl }),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error);
        }

        return await response.json();
    }

    static async joinGame(gameId: string): Promise<OnlineGame> {
        const { $apiBaseUrl } = useNuxtApp();
        const response = await fetch(`${$apiBaseUrl}/games/${gameId}/join`, {
            method: "POST",
            headers: this.getHeaders(),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error);
        }

        return await response.json();
    }

    static move(gameId: string, move: Move): Promise<void> {
        return this.act(gameId, "move", move);
    }

    static resign(gameId: string): Promise<void> {
        return this.act(gameId, "resign");
    }

    static offerDraw(gameId: string): Promise<void> {
        return this.act(gameId, "draw");
    }

    static declineDraw(gameId: string): Promise<void> {
        return this.act(gameId, "draw/decline");
    }

    private static async act(gameId: string, action: string, body: object = {}): Promise<void> {
        const { $apiBaseUrl } = useNuxtApp();
        const response = await fetch(`${$apiBaseUrl}/games/${gameId}/${action}`, {
            method: "POST",
            headers: this.getHeaders(),
            body: JSON.stringify(body),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error);
        }
    }

    static async subscribe(gameId: string, onMessage: (data: any) => void): Promise<() => Promise<void>> {
        if (!this.transmit) {
            const { $apiBaseUrl } = useNuxtApp();
            this.transmit = new Transmit({
                baseUrl: $apiBaseUrl,
            });
        }

        const subscription = this.transmit.subscription(`games/${gameId}`);
        const stopListening = subscription.onMessage(onMessage);
        await subscription.create();

        return async () => {
            stopListening();
            await subscription.delete();
        };
    }
}
