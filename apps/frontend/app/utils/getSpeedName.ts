import type { SpeedCategory } from "@primechess/types";

const names: Record<SpeedCategory, string> = {
    bullet: "Bullet",
    blitz: "Blitz",
    rapid: "Rapid",
    classical: "Classical",
};

export default function (category: SpeedCategory): string {
    return names[category];
}
