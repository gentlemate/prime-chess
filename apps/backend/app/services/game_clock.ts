import type { ClockState, TimeControl } from "@primechess/types";

export class GameClock {
    private times: number[];
    private increment: number;
    private runningIndex: number | null = null;
    private startedAt: number = 0;
    private timeout: NodeJS.Timeout | undefined;
    private onFlag: (playerIndex: number) => void;

    constructor(timeControl: TimeControl, onFlag: (playerIndex: number) => void, times: number[] | null = null) {
        this.times = times ?? [timeControl.initial * 1000, timeControl.initial * 1000];
        this.increment = timeControl.increment * 1000;
        this.onFlag = onFlag;
    }

    start(playerIndex: number): void {
        clearTimeout(this.timeout);
        this.runningIndex = playerIndex;
        this.startedAt = performance.now();
        this.timeout = setTimeout(() => this.onFlag(playerIndex), this.times[playerIndex] + 10);
    }

    press(playerIndex: number): void {
        if (this.runningIndex === playerIndex) {
            this.times[playerIndex] = this.getRemainingTime(playerIndex) + this.increment;
        }

        this.start(1 - playerIndex);
    }

    stop(): void {
        clearTimeout(this.timeout);

        if (this.runningIndex !== null) {
            this.times[this.runningIndex] = this.getRemainingTime(this.runningIndex);
            this.runningIndex = null;
        }
    }

    getFlaggedIndex(): number | null {
        return this.runningIndex !== null && this.getRemainingTime(this.runningIndex) <= 0 ? this.runningIndex : null;
    }

    getState(): ClockState {
        return {
            times: this.times.map((_, index) => this.getRemainingTime(index)),
            runningIndex: this.runningIndex,
        };
    }

    private getRemainingTime(playerIndex: number): number {
        if (this.runningIndex !== playerIndex) return this.times[playerIndex];

        return Math.max(0, Math.round(this.times[playerIndex] - (performance.now() - this.startedAt)));
    }
}
