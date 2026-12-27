import type { ChatMessage, ChessVariant, Account, Move, OnlineGame, SideChoice, TimeControl } from "@primechess/types";
import type { AccountDetails, Credentials } from "~/types/Credentials";

interface FieldError {
    field?: string;
    message: string;
}

export class ApiError extends Error {
    constructor(
        readonly status: number,
        readonly errors: FieldError[],
    ) {
        super(errors[0]?.message ?? "Request failed");
    }
}

export class ApiService {
    private static async request<T>(method: "GET" | "POST", path: string, body: object = {}): Promise<T> {
        const { $apiBaseUrl } = useNuxtApp();
        const response = await fetch(`${$apiBaseUrl}${path}`, {
            method,
            credentials: "include",
            headers: method === "POST" ? { "Content-Type": "application/json" } : {},
            body: method === "POST" ? JSON.stringify(body) : undefined,
        });

        const data = await response.json().catch(() => null);
        if (!response.ok) throw new ApiError(response.status, data?.errors ?? [{ message: data?.message }]);

        return data;
    }

    static async register(details: AccountDetails): Promise<Account> {
        return (await this.request<{ account: Account }>("POST", "/auth/register", details)).account;
    }

    static async login(credentials: Credentials): Promise<Account> {
        return (await this.request<{ account: Account }>("POST", "/auth/login", credentials)).account;
    }

    static async logout(): Promise<void> {
        await this.request("POST", "/auth/logout");
    }

    static async openGuestSession(): Promise<boolean> {
        return (await this.request<{ isNew: boolean }>("POST", "/auth/guest")).isNew;
    }

    static createGame(variant: ChessVariant, timeControl: TimeControl | null, side: SideChoice): Promise<OnlineGame> {
        return this.request("POST", "/games/create", { variant, timeControl, side });
    }

    static joinGame(gameId: string): Promise<OnlineGame> {
        return this.request("POST", `/games/${gameId}/join`);
    }

    static async move(gameId: string, move: Move): Promise<void> {
        await this.request("POST", `/games/${gameId}/move`, move);
    }

    static async abort(gameId: string): Promise<void> {
        await this.request("POST", `/games/${gameId}/abort`);
    }

    static async resign(gameId: string): Promise<void> {
        await this.request("POST", `/games/${gameId}/resign`);
    }

    static async offerDraw(gameId: string): Promise<void> {
        await this.request("POST", `/games/${gameId}/draw`);
    }

    static async declineDraw(gameId: string): Promise<void> {
        await this.request("POST", `/games/${gameId}/draw/decline`);
    }

    static async offerRematch(gameId: string): Promise<void> {
        await this.request("POST", `/games/${gameId}/rematch`);
    }

    static async declineRematch(gameId: string): Promise<void> {
        await this.request("POST", `/games/${gameId}/rematch/decline`);
    }

    static sendMessage(gameId: string, text: string): Promise<ChatMessage> {
        return this.request("POST", `/games/${gameId}/messages`, { text });
    }
}
