import type { Move } from "@primechess/chess-lib";

export default function ({ fromSquare, toSquare, nestedMove, promotion }: Move, isFischerRandom: boolean): string {
    const target: string = isFischerRandom && nestedMove ? nestedMove.fromSquare : toSquare;

    return fromSquare + target + (promotion ?? "");
}
