import { getSpeedCategory, type TimeControl } from "@primechess/types";

export default function (
    playerNames: (string | null)[],
    playerIndex: number | undefined,
    timeControl: TimeControl | null,
): string | null {
    if (playerNames.length === 0) return null;
    if (playerIndex === undefined) return playerNames.map((name) => name ?? "Guest").join(" vs ");

    const speed: string = timeControl ? getSpeedName(getSpeedCategory(timeControl)) : "Unlimited";
    const opponentName: string | null | undefined = playerNames[1 - playerIndex];

    return opponentName ? `${speed} vs ${opponentName}` : `${speed} game`;
}
