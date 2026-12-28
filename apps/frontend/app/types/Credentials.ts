import type { StartingRating } from "@primechess/types";

export interface Credentials {
    identifier: string;
    password: string;
}

export interface AccountDetails {
    username: string;
    email: string;
    password: string;
    startingRating: StartingRating;
    hasDemoGames: boolean;
}
