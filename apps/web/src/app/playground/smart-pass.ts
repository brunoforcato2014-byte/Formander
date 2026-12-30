export interface PrioritySnapshot {
  waiting_for?: unknown;
  turn_number?: unknown;
  phase?: unknown;
  priority_player?: unknown;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function prioritySeat(state: PrioritySnapshot | null): number | null {
  if (!state || !record(state.waiting_for) || state.waiting_for['type'] !== 'Priority') return null;
  const data = state.waiting_for['data'];
  const seat = record(data) ? data['player'] : null;
  return Number.isInteger(seat) && Number(seat) >= 0 && Number(seat) < 4 ? Number(seat) : null;
}

export function decisionSeat(state: PrioritySnapshot | null): number | null {
  const priority = prioritySeat(state);
  if (priority !== null) return priority;
  if (!state || !record(state.waiting_for)) return null;
  const data = state.waiting_for['data'];
  if (!record(data)) return null;
  const direct = data['player'];
  if (Number.isInteger(direct) && Number(direct) >= 0 && Number(direct) < 4) return Number(direct);
  const pending = data['pending'];
  if (!Array.isArray(pending)) return null;
  const first = pending.find((item) => record(item) && Number.isInteger(item['player']));
  return record(first) && Number(first['player']) >= 0 && Number(first['player']) < 4
    ? Number(first['player'])
    : null;
}

export function solePriorityPass(actions: ReadonlyArray<unknown>): { type: 'PassPriority' } | null {
  if (actions.length === 0) return null;
  const distinct = new Set(actions.map((action) => JSON.stringify(action)));
  if (distinct.size !== 1) return null;
  const action = actions[0];
  if (!record(action) || Object.keys(action).length !== 1 || action['type'] !== 'PassPriority')
    return null;
  return { type: 'PassPriority' };
}

export function progressKey(state: PrioritySnapshot | null, revision: unknown): string {
  return JSON.stringify({
    revision,
    waiting: state?.waiting_for,
    turn: state?.turn_number,
    phase: state?.phase,
    priority: state?.priority_player,
  });
}
