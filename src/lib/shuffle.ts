/**
 * Seed that changes once a day and is stable across reloads,
 * e.g. 2026-12-09 -> 20261209.
 */
export function dailySeed(date: Date = new Date()): number {
    return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** Fisher-Yates shuffle with a deterministic seed (does not mutate the input). */
export function seededShuffle<T>(array: T[], seed: number): T[] {
    const arr = [...array];
    const random = (index: number) => {
        const x = Math.sin(seed + index) * 10000;
        return x - Math.floor(x);
    };

    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(random(i) * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}
