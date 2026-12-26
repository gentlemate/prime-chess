import { test } from "@japa/runner";
import { getSpeedCategory } from "@primechess/types";

const minutes = (initial: number, increment = 0) => getSpeedCategory({ initial: initial * 60, increment });

test.group("Speed category", () => {
    test("start each category at 3, 10 and 60 minutes", ({ assert }) => {
        assert.deepEqual([minutes(1), minutes(2)], ["bullet", "bullet"]);
        assert.deepEqual([minutes(3), minutes(9)], ["blitz", "blitz"]);
        assert.deepEqual([minutes(10), minutes(59)], ["rapid", "rapid"]);
        assert.deepEqual([minutes(60), minutes(180)], ["classical", "classical"]);
    });

    test("count the increment of 40 moves", ({ assert }) => {
        assert.equal(minutes(1, 2), "bullet");
        assert.equal(minutes(1, 3), "blitz");
        assert.equal(minutes(5, 8), "rapid");
        assert.equal(minutes(45, 22), "rapid");
        assert.equal(minutes(45, 23), "classical");
    });
});
