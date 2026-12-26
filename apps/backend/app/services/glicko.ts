export interface GlickoRating {
    value: number;
    deviation: number;
    volatility: number;
}

export interface GlickoResult {
    opponent: GlickoRating;
    score: number;
}

const scale = 173.7178;
const systemConstant = 0.5;
const tolerance = 0.000001;

export const maxDeviation = 350;
export const minDeviation = 45;
export const defaultVolatility = 0.06;

export const inflateDeviation = ({ deviation, volatility }: GlickoRating, periodCount: number): number =>
    Math.min(maxDeviation, Math.sqrt(deviation ** 2 + periodCount * (volatility * scale) ** 2));

const updateVolatility = (deviation: number, volatility: number, variance: number, improvement: number): number => {
    const initial = Math.log(volatility ** 2);
    const evaluate = (x: number): number => {
        const total = deviation ** 2 + variance + Math.exp(x);

        return (Math.exp(x) * (improvement ** 2 - total)) / (2 * total ** 2) - (x - initial) / systemConstant ** 2;
    };

    let low = initial;
    let high: number;

    if (improvement ** 2 > deviation ** 2 + variance) {
        high = Math.log(improvement ** 2 - deviation ** 2 - variance);
    } else {
        let step = 1;
        while (evaluate(initial - step * systemConstant) < 0) step++;
        high = initial - step * systemConstant;
    }

    let lowResult = evaluate(low);
    let highResult = evaluate(high);

    while (Math.abs(high - low) > tolerance) {
        const middle = low + ((low - high) * lowResult) / (highResult - lowResult);
        const middleResult = evaluate(middle);

        if (middleResult * highResult <= 0) {
            low = high;
            lowResult = highResult;
        } else {
            lowResult /= 2;
        }

        high = middle;
        highResult = middleResult;
    }

    return Math.exp(low / 2);
};

export const updateRating = (player: GlickoRating, results: GlickoResult[]): GlickoRating => {
    const rating = (player.value - 1500) / scale;
    const deviation = player.deviation / scale;

    let information = 0;
    let scoreGap = 0;

    for (const { opponent, score } of results) {
        const opponentDeviation = opponent.deviation / scale;
        const weight = 1 / Math.sqrt(1 + (3 * opponentDeviation ** 2) / Math.PI ** 2);
        const expectedScore = 1 / (1 + Math.exp(-weight * (rating - (opponent.value - 1500) / scale)));

        information += weight ** 2 * expectedScore * (1 - expectedScore);
        scoreGap += weight * (score - expectedScore);
    }

    const variance = 1 / information;
    const volatility = updateVolatility(deviation, player.volatility, variance, variance * scoreGap);
    const newDeviation = 1 / Math.sqrt(1 / (deviation ** 2 + volatility ** 2) + information);

    return {
        value: (rating + newDeviation ** 2 * scoreGap) * scale + 1500,
        deviation: Math.max(minDeviation, newDeviation * scale),
        volatility,
    };
};
