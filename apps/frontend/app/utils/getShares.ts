export default function (counts: number[]): number[] {
    const total: number = counts.reduce((sum, count) => sum + count, 0);

    return counts.map((count) => (total === 0 ? 0 : Math.round((count / total) * 100)));
}
