export const startingRatings = [800, 1200, 1600] as const;

export type StartingRating = (typeof startingRatings)[number];

export interface Account {
    id: number;
    username: string;
    email: string;
    startingRating: number;
}
