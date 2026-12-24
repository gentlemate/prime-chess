export default function (algebraic: string, halfmoveIndex: number): string {
    const separator: string = halfmoveIndex % 2 === 1 ? ". " : "... ";

    return Math.ceil(halfmoveIndex / 2) + separator + algebraic;
}
