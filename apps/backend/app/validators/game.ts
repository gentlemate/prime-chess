import vine from "@vinejs/vine";
import { ChessVariant } from "@primechess/types";

export const createGameValidator = vine.compile(
    vine.object({
        variant: vine.enum(ChessVariant),
        timeControl: vine
            .object({
                initial: vine.number().withoutDecimals().range([60, 10800]),
                increment: vine.number().withoutDecimals().range([0, 60]),
            })
            .nullable(),
        side: vine.enum(["white", "random", "black"]),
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
