export interface StatisticPeriod {
    label: string;
    days: number | null;
    text: string;
}

export const statisticPeriods: StatisticPeriod[] = [
    { label: "7d", days: 7, text: "in the last 7 days" },
    { label: "30d", days: 30, text: "in the last 30 days" },
    { label: "90d", days: 90, text: "in the last 90 days" },
    { label: "1y", days: 365, text: "in the last year" },
    { label: "All", days: null, text: "since the first game" },
];
