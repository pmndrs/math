import { bench, group } from '@pmndrs/labs';
import * as mulberry32 from '../../src/random/mulberry32';
import { remapClamp, repeat, round, wrap } from '../../src/core/scalar';

const N = 10_000;

function makeValues(seed: number, spread: number): number[] {
    const rand = mulberry32.create(seed);
    const out: number[] = [];
    for (let i = 0; i < N; i++) {
        out.push((mulberry32.sample(rand) * 2 - 1) * spread);
    }
    return out;
}

group('scalar wrap 10k @core @scalar', () => {
    bench('wrap inside the range', function* () {
        const values = makeValues(1, Math.PI);
        const sum = yield () => {
            let sum = 0;
            for (let i = 0; i < N; i++) sum += wrap(values[i], -Math.PI, Math.PI);
            return sum;
        };
        return sum;
    });

    bench('wrap a few periods out', function* () {
        const values = makeValues(1, 3 * 2 * Math.PI);
        const sum = yield () => {
            let sum = 0;
            for (let i = 0; i < N; i++) sum += wrap(values[i], -Math.PI, Math.PI);
            return sum;
        };
        return sum;
    });

    bench('wrap far out', function* () {
        const values = makeValues(1, 1e6);
        const sum = yield () => {
            let sum = 0;
            for (let i = 0; i < N; i++) sum += wrap(values[i], -Math.PI, Math.PI);
            return sum;
        };
        return sum;
    });

    bench('repeat inside the range', function* () {
        const values = makeValues(1, Math.PI);
        const sum = yield () => {
            let sum = 0;
            for (let i = 0; i < N; i++) sum += repeat(values[i], 2 * Math.PI);
            return sum;
        };
        return sum;
    });

    bench('repeat far out', function* () {
        const values = makeValues(1, 1e6);
        const sum = yield () => {
            let sum = 0;
            for (let i = 0; i < N; i++) sum += repeat(values[i], 2 * Math.PI);
            return sum;
        };
        return sum;
    });
});

group('scalar round 10k @core @scalar', () => {
    bench('round', function* () {
        const values = makeValues(1, 1000);
        const sum = yield () => {
            let sum = 0;
            for (let i = 0; i < N; i++) sum += round(values[i]);
            return sum;
        };
        return sum;
    });
});

/** Output ranges for remapClamp: normal, inverted, or a random mix of both directions. */
function makeOutRanges(seed: number, mode: 'normal' | 'inverted' | 'mixed'): [Float64Array, Float64Array] {
    const rand = mulberry32.create(seed);
    const lows = new Float64Array(N);
    const highs = new Float64Array(N);
    for (let i = 0; i < N; i++) {
        const a = mulberry32.sample(rand) * 50;
        const b = 50 + mulberry32.sample(rand) * 50;
        const invert = mode === 'inverted' || (mode === 'mixed' && mulberry32.sample(rand) < 0.5);
        lows[i] = invert ? b : a;
        highs[i] = invert ? a : b;
    }
    return [lows, highs];
}

group('scalar remapClamp 10k @core @scalar', () => {
    // values in [-10, 10] against an input range of [-5, 5]: about half get clamped
    for (const mode of ['normal', 'inverted', 'mixed'] as const) {
        bench(`remapClamp ${mode} output range`, function* () {
            const values = makeValues(1, 10);
            const [lows, highs] = makeOutRanges(2, mode);
            const sum = yield () => {
                let sum = 0;
                for (let i = 0; i < N; i++) sum += remapClamp(values[i], -5, 5, lows[i], highs[i]);
                return sum;
            };
            return sum;
        });
    }

    bench('remapClamp constant output range', function* () {
        const values = makeValues(1, 10);
        const sum = yield () => {
            let sum = 0;
            for (let i = 0; i < N; i++) sum += remapClamp(values[i], -5, 5, 0, 1);
            return sum;
        };
        return sum;
    });
});
