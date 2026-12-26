export default function (change: number): string {
    return change > 0 ? `+${change}` : String(change);
}
