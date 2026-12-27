import type { MoveQuality } from "~/types/GameAnalysis";

interface MoveQualityStyle {
    label: string;
    symbol: string | null;
    severity: "success" | "info" | "secondary" | "warn" | "danger";
    badge?: string;
    dot: string;
}

export const moveQualities: Record<MoveQuality, MoveQualityStyle> = {
    brilliant: {
        label: "Brilliant",
        symbol: "!!",
        severity: "secondary",
        badge: "bg-violet-500/16! text-violet-300!",
        dot: "bg-violet-400",
    },
    great: { label: "Great", symbol: "!", severity: "info", dot: "bg-sky-400" },
    best: { label: "Best", symbol: null, severity: "success", dot: "bg-primary-400" },
    good: { label: "Good", symbol: null, severity: "secondary", dot: "bg-surface-400" },
    inaccuracy: {
        label: "Inaccuracy",
        symbol: "?!",
        severity: "secondary",
        badge: "bg-yellow-500/16! text-yellow-300!",
        dot: "bg-yellow-400",
    },
    mistake: { label: "Mistake", symbol: "?", severity: "warn", dot: "bg-orange-400" },
    blunder: { label: "Blunder", symbol: "??", severity: "danger", dot: "bg-red-500" },
};
