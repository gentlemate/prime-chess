import type { ChatMessage, ClockState, PromotionPiece } from "@primechess/types";
import type { UnwrapNestedRefs } from "vue";

type ChessCore = UnwrapNestedRefs<ReturnType<typeof useGameCore>>;

export type ReceivedClock = ClockState & { receivedAt: number };

export type ReceivedCountdown = { time: number; receivedAt: number };

export type Premove = { from: string; to: string };

export type ChessGame = Omit<ChessCore, "tryMove" | "cancelLastMove"> & {
    tryMove: (from: string, to: string, promotion?: PromotionPiece) => unknown;
    canPremove?: boolean;
    premove?: Premove | null;
    setPremove?: (from: string, to: string) => void;
    cancelPremove?: () => void;
    loseOnTime?: (playerIndex: number) => void;
    clock?: ReceivedClock | null;
    firstMoveCountdown?: ReceivedCountdown | null;
    isWaiting?: boolean;
    isReview?: boolean;
    isSpectating?: boolean;
    spectatorCount?: number;
    messages?: ChatMessage[];
    sendMessage?: (text: string) => Promise<boolean>;
    canChat?: boolean;
    isRated?: boolean;
    playerNames?: (string | null)[];
    playerRatings?: (number | null)[];
    ratingChanges?: (number | null)[];
};
