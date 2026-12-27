import type { DrawReason, GameStatus } from "@primechess/chess-lib";
import type { GameOutcome } from "@primechess/types";

const winReasons = {
    checkmate: "Checkmate",
    resignation: "Resignation",
    timeout: "Timeout",
};

const drawReasons: Record<DrawReason | "agreement" | "timeout", string> = {
    stalemate: "Stalemate",
    "fifty-move-rule": "Fifty-move rule",
    "threefold-repetition": "Threefold repetition",
    "insufficient-material": "Insufficient material",
    agreement: "Agreement",
    timeout: "Timeout with insufficient material",
};

export default function (
    status: GameStatus | GameOutcome,
    playerIndex?: number,
): { title: string; reason: string; severity: "success" | "danger" | "info" } | null {
    if (status.state === "ongoing") return null;

    if (status.state === "aborted") {
        return { title: "Game aborted", reason: "Nobody wins, and the game does not count", severity: "info" };
    }

    if (status.state === "draw") {
        return { title: "Draw", reason: drawReasons[status.reason], severity: "info" };
    }

    const reason: string = winReasons[status.state];

    if (playerIndex === undefined) {
        return { title: status.winner === "w" ? "White wins" : "Black wins", reason, severity: "success" };
    }

    const isWon: boolean = (status.winner === "w" ? 0 : 1) === playerIndex;

    return isWon
        ? { title: "You won", reason, severity: "success" }
        : { title: "You lost", reason, severity: "danger" };
}
