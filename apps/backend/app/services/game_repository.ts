import { DateTime } from "luxon";
import GameModel from "#models/game";
import type { Game } from "../types/game.js";

export class GameRepository {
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
            whiteUserId: white.userId,
            whiteGuestId: white.guestId,
            blackUserId: black?.userId ?? null,
            blackGuestId: black?.guestId ?? null,
            whiteTime: times?.[0] ?? null,
            blackTime: times?.[1] ?? null,
            drawOfferIndex: game.drawOfferIndex,
            status: status.state,
            winner: "winner" in status ? status.winner : null,
            drawReason: "reason" in status ? status.reason : null,
            startedAt: record.startedAt ?? (black ? DateTime.now() : null),
            endedAt: record.endedAt ?? (status.state === "ongoing" ? null : DateTime.now()),
        });

        await record.save();
    }
}
