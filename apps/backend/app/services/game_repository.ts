import vine from "@vinejs/vine";
import { DateTime } from "luxon";
import GameModel from "#models/game";
import type { GameOutcome } from "@primechess/types";
import type { Game, Identity, StoredGame } from "../types/game.js";

export class GameRepository {
    async find(gameId: string): Promise<StoredGame | null> {
        if (!vine.helpers.isUUID(gameId)) return null;

        const record = await GameModel.query().where("id", gameId).preload("whiteUser").preload("blackUser").first();

        if (!record) return null;

        const players: Identity[] = [
            { userId: record.whiteUserId, guestId: record.whiteGuestId, username: record.whiteUser?.username ?? null },
            { userId: record.blackUserId, guestId: record.blackGuestId, username: record.blackUser?.username ?? null },
        ];

        return {
            id: record.id,
            variant: record.variant,
            timeControl:
                record.initialTime === null ? null : { initial: record.initialTime, increment: record.increment ?? 0 },
            initialFen: record.initialFen,
            moves: record.moves,
            players: record.startedAt
                ? players
                : players.map((player) => (player.userId === null && player.guestId === null ? null : player)),
            times: record.whiteTime === null || record.blackTime === null ? null : [record.whiteTime, record.blackTime],
            drawOfferIndex: record.drawOfferIndex,
            outcome: this.getOutcome(record),
        };
    }

    async save(game: Game): Promise<void> {
        const history = game.chess.getHistory();
        const status = game.outcome ?? game.chess.getStatus();
        const times = game.clock?.getState().times ?? null;
        const [white, black] = game.players;

        const record = await GameModel.firstOrNew({ id: game.id });

        record.merge({
            variant: game.variant,
            initialFen: history[0].fen,
            moves: history.slice(1).map(({ move }, index) => ({
                from: move!.fromSquare,
                to: move!.toSquare,
                promotion: move!.promotion,
                algebraic: move!.algebraic ?? "",
                time: game.moveTimes[index] ?? null,
            })),
            initialTime: game.timeControl?.initial ?? null,
            increment: game.timeControl?.increment ?? null,
            whiteUserId: white?.userId ?? null,
            whiteGuestId: white?.guestId ?? null,
            blackUserId: black?.userId ?? null,
            blackGuestId: black?.guestId ?? null,
            whiteTime: times?.[0] ?? null,
            blackTime: times?.[1] ?? null,
            drawOfferIndex: game.drawOfferIndex,
            status: status.state,
            winner: "winner" in status ? status.winner : null,
            drawReason: "reason" in status ? status.reason : null,
            startedAt: record.startedAt ?? (white && black ? DateTime.now() : null),
            endedAt: record.endedAt ?? (status.state === "ongoing" ? null : DateTime.now()),
        });

        await record.save();
    }

    async deleteUnjoined(before: Date): Promise<void> {
        await GameModel.query().whereNull("startedAt").where("createdAt", "<", before).delete();
    }

    private getOutcome({ status, winner, drawReason }: GameModel): GameOutcome | null {
        if ((status === "resignation" || status === "timeout") && winner) return { state: status, winner };
        if (status === "draw" && (drawReason === "agreement" || drawReason === "timeout")) {
            return { state: "draw", reason: drawReason };
        }

        return null;
    }
}
