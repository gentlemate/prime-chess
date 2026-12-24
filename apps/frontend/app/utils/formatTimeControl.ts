import type { TimeControl } from "@primechess/types";

export default function (timeControl: TimeControl | null): string {
    return timeControl ? `${timeControl.initial / 60}+${timeControl.increment}` : "Unlimited";
}
