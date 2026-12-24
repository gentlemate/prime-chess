import { test } from "@japa/runner";
import { setTimeout } from "node:timers/promises";
import { GameClock } from "#services/game_clock";

test.group("Game clock", () => {
    test("start with the full time for both players", ({ assert }) => {
        const clock = new GameClock({ initial: 60, increment: 0 }, () => {});

        assert.deepEqual(clock.getState(), { times: [60000, 60000], runningIndex: null });
    });

    test("start the clock of the second player after the first move", ({ assert, cleanup }) => {
        const clock = new GameClock({ initial: 60, increment: 5 }, () => {});
        cleanup(() => clock.stop());
        clock.press(0);

        assert.equal(clock.getState().times[0], 60000);
        assert.equal(clock.getState().runningIndex, 1);
    });

    test("add the increment after each move", async ({ assert, cleanup }) => {
        const clock = new GameClock({ initial: 60, increment: 5 }, () => {});
        cleanup(() => clock.stop());
        clock.press(0);
        await setTimeout(100);
        clock.press(1);

        const { times, runningIndex } = clock.getState();
        assert.equal(runningIndex, 0);
        assert.isBelow(times[1], 64950);
        assert.isAbove(times[1], 64000);
    });

    test("flag the player who runs out of time", async ({ assert }) => {
        const flagged: (number | null)[] = [];
        const clock: GameClock = new GameClock({ initial: 0.1, increment: 0 }, () =>
            flagged.push(clock.getFlaggedIndex()),
        );
        clock.press(0);
        await setTimeout(250);

        assert.deepEqual(flagged, [1]);
        assert.equal(clock.getState().times[1], 0);
    });

    test("keep the remaining times once stopped", async ({ assert }) => {
        let flagCount = 0;
        const clock = new GameClock({ initial: 0.1, increment: 0 }, () => flagCount++);
        clock.press(0);
        clock.stop();
        await setTimeout(200);

        assert.equal(flagCount, 0);
        assert.isNull(clock.getState().runningIndex);
        assert.isAbove(clock.getState().times[1], 0);
    });
});
