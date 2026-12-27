import { io, type Socket } from "socket.io-client";
import { ApiService } from "~/services/ApiService";
import type { ClientEvents, GameEvent, LiveGame, MatchRequest, OpenGame, ServerEvents } from "@primechess/types";

type RealtimeSocket = Socket<ServerEvents, ClientEvents>;

export class RealtimeService {
    private static socket: RealtimeSocket | null = null;
    private static listenerCount = 0;

    static async openSession(): Promise<void> {
        if (await ApiService.openGuestSession()) this.reconnect();
    }

    static reconnect(): void {
        if (this.socket?.active) this.socket.disconnect().connect();
    }

    static subscribe(
        gameId: string,
        onEvent: (event: GameEvent) => void,
        onReconnect: () => void,
    ): Promise<() => void> {
        const socket = this.getSocket();
        const receive = (receivedId: string, event: GameEvent): void => {
            if (receivedId === gameId) onEvent(event);
        };

        socket.on("game:event", receive);

        return this.listen(
            () => socket.timeout(10000).emitWithAck("game:listen", gameId),
            () => {
                socket.off("game:event", receive);
                if (socket.connected) socket.emit("game:leave", gameId);
            },
            onReconnect,
        );
    }

    static search(request: MatchRequest, onFound: (gameId: string) => void): Promise<() => void> {
        const socket = this.getSocket();

        socket.on("matchmaking:found", onFound);

        return this.listen(
            () => socket.timeout(10000).emitWithAck("matchmaking:search", request),
            () => {
                socket.off("matchmaking:found", onFound);
                if (socket.connected) socket.emit("matchmaking:cancel");
            },
        );
    }

    static watchOpenGames(onUpdate: (openGames: OpenGame[]) => void): Promise<() => void> {
        const socket = this.getSocket();

        socket.on("lobby:update", onUpdate);

        return this.listen(
            async () => {
                onUpdate(await socket.timeout(10000).emitWithAck("lobby:listen"));
                return true;
            },
            () => {
                socket.off("lobby:update", onUpdate);
                if (socket.connected) socket.emit("lobby:leave");
            },
        );
    }

    static watchLiveGames(onUpdate: (liveGames: LiveGame[]) => void): Promise<() => void> {
        const socket = this.getSocket();

        socket.on("live:update", onUpdate);

        return this.listen(
            async () => {
                onUpdate(await socket.timeout(10000).emitWithAck("live:listen"));
                return true;
            },
            () => {
                socket.off("live:update", onUpdate);
                if (socket.connected) socket.emit("live:leave");
            },
        );
    }

    static async joinOpenGame(openGameId: string): Promise<string | null> {
        await this.openSession();

        return this.getSocket().timeout(10000).emitWithAck("lobby:join", openGameId);
    }

    private static async listen(
        request: () => Promise<boolean>,
        onStop: () => void,
        onReconnect?: () => void,
    ): Promise<() => void> {
        const socket = this.getSocket();
        let isStopped = false;

        const restore = async (): Promise<void> => {
            try {
                await request();
            } catch (error) {
                console.error("Failed to restore the connection.", error);
            }

            onReconnect?.();
        };

        const stop = (): void => {
            if (isStopped) return;

            isStopped = true;
            onStop();
            socket.off("connect", restore);
            this.listenerCount--;
            if (this.listenerCount === 0) socket.disconnect();
        };

        this.listenerCount++;
        if (!socket.active) socket.connect();

        try {
            if (!(await request())) throw new Error("The server refused the request");
        } catch (error) {
            stop();
            throw error;
        }

        if (!isStopped) socket.on("connect", restore);

        return stop;
    }

    private static getSocket(): RealtimeSocket {
        if (this.socket) return this.socket;

        const { $apiBaseUrl } = useNuxtApp();
        const socket: RealtimeSocket = io(new URL($apiBaseUrl, window.location.origin).origin, {
            autoConnect: false,
            withCredentials: true,
            transports: ["websocket", "polling"],
            tryAllTransports: true,
        });

        socket.on("connect_error", () => {
            if (socket.active) return;

            setTimeout(() => {
                if (this.listenerCount > 0 && !socket.active) socket.connect();
            }, 2000);
        });

        window.addEventListener("pagehide", () => socket.disconnect());
        window.addEventListener("pageshow", ({ persisted }) => {
            if (persisted && this.listenerCount > 0 && !socket.active) socket.connect();
        });

        this.socket = socket;

        return socket;
    }
}
