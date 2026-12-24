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
    }),
);
