import vine from "@vinejs/vine";
import { ChessVariant, playedGameSorts, speedCategories } from "@primechess/types";

export const playedGamesValidator = vine.compile(
    vine.object({
        page: vine.number().withoutDecimals().range([1, 100000]).optional(),
        perPage: vine.number().withoutDecimals().range([1, 50]).optional(),
        variant: vine.number().in([ChessVariant.Standard, ChessVariant.FischerRandom]).optional(),
        opponent: vine.string().trim().maxLength(50).optional(),
        sort: vine.enum(playedGameSorts).optional(),
        direction: vine.enum(["asc", "desc"]).optional(),
    }),
);

export const rankingValidator = vine.compile(
    vine.object({
        params: vine.object({ category: vine.enum(speedCategories) }),
    }),
);
