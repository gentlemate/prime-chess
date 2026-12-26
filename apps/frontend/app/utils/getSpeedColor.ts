import type { SpeedCategory } from "@primechess/types";

const colors: Record<SpeedCategory, string> = {
    bullet: "text-orange-400",
    blitz: "text-primary-400",
    rapid: "text-sky-400",
    classical: "text-pink-400",
};

export default function (category: SpeedCategory): string {
    return colors[category];
}
