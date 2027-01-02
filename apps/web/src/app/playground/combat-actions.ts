export type CombatAction = { type: string; [key: string]: unknown };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function id(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

export function attackPairs(action: CombatAction): [number, number][] | null {
  if (action.type !== 'DeclareAttackers' || !record(action['data'])) return null;
  const { attacks, bands } = action['data'];
  if (!Array.isArray(attacks) || !Array.isArray(bands) || bands.length) return null;
  const pairs: [number, number][] = [];
  for (const item of attacks) {
    if (
      !Array.isArray(item) ||
      item.length !== 2 ||
      !id(item[0]) ||
      !record(item[1]) ||
      item[1]['type'] !== 'Player' ||
      !id(item[1]['data'])
    )
      return null;
    pairs.push([item[0], item[1]['data']]);
  }
  return pairs;
}

export function blockPairs(action: CombatAction): [number, number][] | null {
  if (action.type !== 'DeclareBlockers' || !record(action['data'])) return null;
  const { assignments } = action['data'];
  if (!Array.isArray(assignments)) return null;
  const pairs: [number, number][] = [];
  for (const item of assignments) {
    if (!Array.isArray(item) || item.length !== 2 || !id(item[0]) || !id(item[1])) return null;
    pairs.push([item[0], item[1]]);
  }
  return pairs;
}

export function matchingCombatAction(
  actions: readonly CombatAction[],
  draft: ReadonlyMap<number, number>,
  kind: 'attack' | 'block',
): CombatAction | null {
  const expected = [...draft].sort((a, b) => a[0] - b[0]);
  return (
    actions.find((action) => {
      const pairs = kind === 'attack' ? attackPairs(action) : blockPairs(action);
      if (!pairs || pairs.length !== expected.length) return false;
      pairs.sort((a, b) => a[0] - b[0]);
      return pairs.every(
        ([source, target], index) => source === expected[index][0] && target === expected[index][1],
      );
    }) ?? null
  );
}

export function combatTargets(
  actions: readonly CombatAction[],
  source: number,
  kind: 'attack' | 'block',
): number[] {
  const targets = new Set<number>();
  for (const action of actions) {
    const pairs = kind === 'attack' ? attackPairs(action) : blockPairs(action);
    for (const [from, to] of pairs ?? []) if (from === source) targets.add(to);
  }
  return [...targets];
}
