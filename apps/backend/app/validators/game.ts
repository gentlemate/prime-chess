import vine from "@vinejs/vine";
import { ChessVariant } from "@primechess/types";

const timeControl = () =>
    vine.object({
        initial: vine.number().withoutDecimals().range([60, 10800]),
        increment: vine.number().withoutDecimals().range([0, 60]),
    });

export const createGameValidator = vine.compile(
    vine.object({
        variant: vine.enum(ChessVariant),
        timeControl: timeControl().nullable(),
        side: vine.enum(["white", "random", "black"]),
    }),
);

export const matchRequestValidator = vine.compile(
    vine.object({
        variant: vine.enum(ChessVariant),
        timeControl: timeControl(),
        isRated: vine.boolean({ strict: true }),
        ratingRange: vine.number().withoutDecimals().range([50, 1000]).nullable(),
    }),
);

export const messageValidator = vine.compile(
    vine.object({
        text: vine.string().trim().minLength(1).maxLength(200),
    }),
);

const square = () => vine.string().regex(/^[a-z]\d{1,2}$/);

export const moveValidator = vine.compile(
    vine.object({
        from: square(),
        to: square(),
        promotion: vine.enum(["q", "r", "b", "n"]).optional(),
    }),
);
