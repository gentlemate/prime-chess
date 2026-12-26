import type { TimeControl } from "./TimeControl.js";

export const speedCategories = ["bullet", "blitz", "rapid", "classical"] as const;

export type SpeedCategory = (typeof speedCategories)[number];

export const getSpeedCategory = ({ initial, increment }: TimeControl): SpeedCategory => {
    const expectedDuration: number = initial + 40 * increment;

    if (expectedDuration < 180) return "bullet";

    if (expectedDuration < 600) return "blitz";

    return expectedDuration < 3600 ? "rapid" : "classical";
};
