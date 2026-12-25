import { ChessVariant, type Account, type Move, type OnlineGame, type TimeControl } from "@primechess/types";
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

    static createGame(
        variant: ChessVariant = ChessVariant.Standard,
        timeControl: TimeControl | null = null,
    ): Promise<OnlineGame> {
        return this.request("POST", "/games/create", { variant, timeControl });
    }

    static joinGame(gameId: string): Promise<OnlineGame> {
        return this.request("POST", `/games/${gameId}/join`);
    }

    static async move(gameId: string, move: Move): Promise<void> {
        await this.request("POST", `/games/${gameId}/move`, move);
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
}
