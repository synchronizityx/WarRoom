export interface Card {
  id: string;
  tags: string[];
  minTurn: number;
  requires?: string | null;
}

export const ACCOUNTABILITY_SHARE = 0.05;
export const ACCOUNTABILITY_GAP = 10;

export function nationShare(total: number) {
  if (total >= 15) return Math.min(0.45, Math.max(0.35, Math.min(0.4, total * 0.02) + 0.15));
  return Math.min(0.4, total * 0.02);
}

function aliasSet(nationTag: string | string[]) {
  const list = Array.isArray(nationTag) ? nationTag : [nationTag];
  const set = new Set<string>();
  for (const raw of list) {
    const tag = String(raw || "").toLowerCase();
    if (!tag) continue;
    set.add(tag);
    if (tag.startsWith("country:")) set.add(tag.slice(8));
    else set.add(`country:${tag}`);
  }
  return set;
}

function tagsMatch(cardTags: string[] | undefined, aliases: Set<string>) {
  for (const raw of cardTags || []) {
    const tag = String(raw || "").toLowerCase();
    if (aliases.has(tag) || (tag.startsWith("country:") && aliases.has(tag.slice(8)))) return true;
  }
  return false;
}

export function cardIsOwn(card: Card, nationTag: string | string[]) {
  return tagsMatch(card.tags, aliasSet(nationTag));
}

function isAccountability(card: Card) {
  return (card.tags || []).some((tag) => String(tag).toLowerCase() === "accountability");
}

export function pickEvent<T extends Card>(
  deck: T[],
  nationTag: string | string[],
  turn: number,
  seen: Set<string>,
  rng = Math.random,
  lastAccountabilityTurn = -10,
): T | undefined {
  const aliases = aliasSet(nationTag);
  const ownIds = new Set<string>();
  let total = 0;
  for (const card of deck) {
    if (!tagsMatch(card.tags, aliases) || isAccountability(card)) continue;
    total += 1;
    ownIds.add(card.id);
  }
  const open = deck.filter(
    (c) => !seen.has(c.id) && turn >= c.minTurn && (!c.requires || seen.has(c.requires)),
  );
  const chapter = open.find((c) => ownIds.has(c.id) && c.tags.includes("nation_story"));
  if (chapter) return chapter;

  const exposes = open.filter((c) => tagsMatch(c.tags, aliases) && isAccountability(c));
  if (exposes.length && turn - lastAccountabilityTurn >= ACCOUNTABILITY_GAP && rng() < ACCOUNTABILITY_SHARE) {
    return exposes[Math.floor(rng() * exposes.length)];
  }

  const rest = open.filter((c) => !isAccountability(c));
  const own = rest.filter((c) => ownIds.has(c.id));
  const general = rest.filter((c) => !c.tags.includes("nation_story") && !ownIds.has(c.id));
  const share = nationShare(total);
  const pool = own.length && (rng() < share || !general.length) ? own : general;
  if (!pool.length) return rest[Math.floor(rng() * rest.length)];
  return pool[Math.floor(rng() * pool.length)];
}
