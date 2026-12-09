/**
 * Seed that changes once a day (at midnight in Belgium, whatever timezone the
 * server runs in) and is stable across reloads, e.g. 2026-12-09 -> 20261209.
 */
export function dailySeed(date: Date = new Date()): number {
    // Read year/month/day as separate parts, so we don't depend on how a locale formats dates
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Europe/Brussels",
        year: "numeric",
        month: "numeric",
        day: "numeric",
    }).formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
    return part("year") * 10000 + part("month") * 100 + part("day");
}

/** Small seeded PRNG (mulberry32): returns a function giving floats in [0, 1). */
function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Fisher-Yates shuffle with a deterministic seed (does not mutate the input).
 * The seed is scrambled first, so nearby seeds (seed, seed + 1, tomorrow's
 * seed, ...) give unrelated orders.
 */
export function seededShuffle<T>(array: T[], seed: number): T[] {
    const arr = [...array];
    const random = mulberry32(Math.imul(seed, 0x9e3779b1));

    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}
