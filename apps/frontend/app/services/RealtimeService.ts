import { io, type Socket } from "socket.io-client";
import type { ClientEvents, GameEvent, ServerEvents } from "@primechess/types";

export class RealtimeService {
    private static socket: Socket<ServerEvents, ClientEvents> | null = null;
    private static listenerCount = 0;

    static async subscribe(
        gameId: string,
        onEvent: (event: GameEvent) => void,
        onReconnect: () => void,
    ): Promise<() => void> {
        const socket = this.getSocket();
        const listen = (): Promise<boolean> => socket.timeout(10000).emitWithAck("game:listen", gameId);

        const receive = (receivedId: string, event: GameEvent): void => {
            if (receivedId === gameId) onEvent(event);
        };

        const restore = async (): Promise<void> => {
            try {
                await listen();
            } catch (error) {
                console.error("Failed to listen to the game again.", error);
            }

            onReconnect();
        };

        let isStopped = false;
        const stop = (): void => {
            if (isStopped) return;

            isStopped = true;
            socket.off("game:event", receive);
            socket.off("connect", restore);
            this.listenerCount--;
            if (this.listenerCount === 0) socket.disconnect();
        };

        this.listenerCount++;
        socket.on("game:event", receive);
        socket.connect();

        try {
            if (!(await listen())) throw new Error("Failed to listen to the game");
        } catch (error) {
            stop();
            throw error;
        }

        if (!isStopped) socket.on("connect", restore);

        return stop;
    }

    private static getSocket(): Socket<ServerEvents, ClientEvents> {
        if (this.socket) return this.socket;

        const { $apiBaseUrl } = useNuxtApp();
        const socket: Socket<ServerEvents, ClientEvents> = io($apiBaseUrl, {
            autoConnect: false,
            withCredentials: true,
            transports: ["websocket", "polling"],
            tryAllTransports: true,
        });

        socket.on("connect_error", () => {
            if (socket.active) return;

            setTimeout(() => {
                if (this.listenerCount > 0) socket.connect();
            }, 2000);
        });

        this.socket = socket;

        return socket;
    }
}
