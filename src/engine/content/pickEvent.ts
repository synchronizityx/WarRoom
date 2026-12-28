export interface Card {
  id: string;
  tags: string[];
  minTurn: number;
  requires?: string | null;
}

export function nationShare(total: number) {
  if (total >= 15) return Math.min(0.45, Math.max(0.35, Math.min(0.4, total * 0.02) + 0.15));
  return Math.min(0.4, total * 0.02);
}

export function pickEvent<T extends Card>(
  deck: T[],
  nationTag: string,
  turn: number,
  seen: Set<string>,
  rng = Math.random,
): T | undefined {
  const tag = (nationTag || "").toLowerCase();
  const open = deck.filter(
    (c) => !seen.has(c.id) && turn >= c.minTurn && (!c.requires || seen.has(c.requires)),
  );
  const chapter = open.find((c) => c.tags.includes(tag) && c.tags.includes("nation_story"));
  if (chapter) return chapter;

  const own = open.filter((c) => c.tags.includes(tag) || c.tags.includes(`country:${tag}`));
  const general = open.filter((c) => !c.tags.includes("nation_story") && !own.includes(c));
  const total = deck.filter((c) => c.tags.includes(tag) || c.tags.includes(`country:${tag}`)).length;
  const share = nationShare(total);
  const pool = own.length && (rng() < share || !general.length) ? own : general;
  if (!pool.length) return open[Math.floor(rng() * open.length)];
  return pool[Math.floor(rng() * pool.length)];
}
