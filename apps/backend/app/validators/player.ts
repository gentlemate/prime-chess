import vine from "@vinejs/vine";
import { speedCategories } from "@primechess/types";

export const playedGamesValidator = vine.compile(
    vine.object({
        page: vine.number().withoutDecimals().range([1, 100000]).optional(),
        perPage: vine.number().withoutDecimals().range([1, 50]).optional(),
    }),
);

export const rankingValidator = vine.compile(
    vine.object({
        params: vine.object({ category: vine.enum(speedCategories) }),
    }),
);
