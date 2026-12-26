import { ChessVariant } from "@primechess/types";

export default function (variant: ChessVariant): string {
    return variant === ChessVariant.FischerRandom ? "Fischer random" : "Standard";
}
