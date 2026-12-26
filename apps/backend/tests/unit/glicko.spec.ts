import { test } from "@japa/runner";
import { inflateDeviation, updateRating } from "#services/glicko";

const rating = (value: number, deviation: number) => ({ value, deviation, volatility: 0.06 });

test.group("Glicko-2", () => {
    test("match the example published with the algorithm", ({ assert }) => {
        const updated = updateRating(rating(1500, 200), [
            { opponent: rating(1400, 30), score: 1 },
            { opponent: rating(1550, 100), score: 0 },
            { opponent: rating(1700, 300), score: 0 },
        ]);

        assert.closeTo(updated.value, 1464.06, 0.02);
        assert.closeTo(updated.deviation, 151.52, 0.02);
        assert.closeTo(updated.volatility, 0.05999, 0.00001);
    });

    test("move new players more than established ones", ({ assert }) => {
        const opponent = rating(1500, 60);
        const newcomer = updateRating(rating(1500, 350), [{ opponent, score: 1 }]);
        const established = updateRating(rating(1500, 60), [{ opponent, score: 1 }]);

        assert.isAbove(newcomer.value - 1500, 100);
        assert.isAtLeast(established.value - 1500, 5);
        assert.isBelow(established.value - 1500, 15);
    });

    test("keep equal players equal after a draw", ({ assert }) => {
        const updated = updateRating(rating(1500, 80), [{ opponent: rating(1500, 80), score: 0.5 }]);

        assert.closeTo(updated.value, 1500, 0.001);
    });

    test("stay finite after extreme results", ({ assert }) => {
        const updated = updateRating(rating(800, 45), [{ opponent: rating(2800, 45), score: 1 }]);

        assert.isTrue(Object.values(updated).every((value) => Number.isFinite(value)));
        assert.isAbove(updated.value, 800);
    });

    test("trust a rating less after a long break", ({ assert }) => {
        assert.equal(inflateDeviation(rating(1500, 60), 0), 60);
        assert.isAbove(inflateDeviation(rating(1500, 60), 70), 90);
        assert.equal(inflateDeviation(rating(1500, 60), 100000), 350);
    });
});
