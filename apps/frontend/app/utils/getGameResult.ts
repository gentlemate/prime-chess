import type { DrawReason, GameStatus } from "@primechess/chess-lib";

const drawReasons: Record<DrawReason, string> = {
    stalemate: "Stalemate",
    "fifty-move-rule": "Fifty-move rule",
    "threefold-repetition": "Threefold repetition",
    "insufficient-material": "Insufficient material",
};

export default function (
    status: GameStatus,
    playerIndex?: number,
): { title: string; reason: string; severity: "success" | "danger" | "info" } | null {
    if (status.state === "ongoing") return null;

    if (status.state === "draw") {
        return { title: "Draw", reason: drawReasons[status.reason], severity: "info" };
    }

    if (playerIndex === undefined) {
        return { title: status.winner === "w" ? "White wins" : "Black wins", reason: "Checkmate", severity: "success" };
    }

    const isWon: boolean = (status.winner === "w" ? 0 : 1) === playerIndex;

    return isWon
        ? { title: "You won", reason: "Checkmate", severity: "success" }
        : { title: "You lost", reason: "Checkmate", severity: "danger" };
}
