import type { PlayedGame } from "@primechess/types";

const names = { success: "Won", danger: "Lost", info: "Draw" };

export default function ({ end, playerIndex }: PlayedGame) {
    const { severity, reason } = getGameResult(end, playerIndex)!;

    return { severity, reason, outcome: names[severity] };
}
