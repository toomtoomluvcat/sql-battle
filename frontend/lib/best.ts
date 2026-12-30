/** The furthest endless run on this device, for each difficulty. */
const all = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem("endless") ?? "{}"); } catch { return {}; } };
export const best = (level: string) => all()[level] ?? 0;
export const keepBest = (level: string, n: number) => { try { if (n > best(level)) localStorage.setItem("endless", JSON.stringify({ ...all(), [level]: n })); } catch { /* private mode */ } };
