import { Component, OnDestroy, OnInit, effect, inject, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { PlaygroundStore } from './playground.store';
import { CardTile } from './card-tile';
import { combatTargets, matchingCombatAction, type CombatAction } from './combat-actions';

type CombatArrow = { x1: number; y1: number; x2: number; y2: number; kind: 'attack' | 'block' };

@Component({
  selector: 'app-playground',
  imports: [JsonPipe, CardTile],
  providers: [PlaygroundStore],
  templateUrl: './playground.html',
  styleUrl: './playground.scss',
})
export class Playground implements OnDestroy, OnInit {
  readonly store = inject(PlaygroundStore);
  readonly staging = /^formander-edge-staging\.[^.]+\.workers\.dev$/.test(location.hostname);
  readonly local = this.staging || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  seed = 42;
  firstPlayer = 0;
  focusedSeat: number | null = null;
  handFilter: 'all' | 'creatures' | 'lands' | 'other' = 'all';
  stackOpen = false;
  toolsOpen = false;
  tableName = 'Mesa do Formander';
  readonly bottomSelected = new Set<number>();
  readonly attackDraft = new Map<number, number>();
  readonly blockDraft = new Map<number, number>();
  selectedCombatCardId: number | null = null;
  readonly combatArrows = signal<CombatArrow[]>([]);
  readonly boardSize = signal({ width: 1, height: 1 });
  private readonly refreshArrowsOnLayout = () =>
    requestAnimationFrame(() => this.refreshCombatArrows());
  readonly seats = ['Você', 'Lugar 2', 'Lugar 3', 'Lugar 4'];
  readonly phases = [
    ['Untap', 'Desvirar'],
    ['Upkeep', 'Manutenção'],
    ['Draw', 'Compra'],
    ['PreCombatMain', 'Principal 1'],
    ['BeginCombat', 'Início combate'],
    ['DeclareAttackers', 'Atacantes'],
    ['DeclareBlockers', 'Bloqueadores'],
    ['CombatDamage', 'Dano'],
    ['EndCombat', 'Fim combate'],
    ['PostCombatMain', 'Principal 2'],
    ['End', 'Etapa final'],
    ['Cleanup', 'Limpeza'],
  ] as const;

  constructor() {
    effect(() => {
      this.store.view();
      this.attackDraft.clear();
      this.blockDraft.clear();
      this.selectedCombatCardId = null;
      this.refreshArrowsOnLayout();
    });
  }

  ngOnInit(): void {
    if (this.local) void this.store.loadBundledFixture();
    window.addEventListener('resize', this.refreshArrowsOnLayout);
    document.addEventListener('scroll', this.refreshArrowsOnLayout, true);
  }

  combatMode(): 'attack' | 'block' | null {
    if (this.store.responsibleSeat() !== this.store.selectedSeat()) return null;
    const waiting = this.store.state()?.['waiting_for'];
    if (!waiting || typeof waiting !== 'object' || !('type' in waiting)) return null;
    return waiting.type === 'DeclareAttackers'
      ? 'attack'
      : waiting.type === 'DeclareBlockers'
        ? 'block'
        : null;
  }

  combatActions(): CombatAction[] {
    return this.store.distinctActions();
  }

  attackTargets(id: number): number[] {
    return combatTargets(this.combatActions(), id, 'attack');
  }

  blockTargets(id: number): number[] {
    return combatTargets(this.combatActions(), id, 'block');
  }

  combatAction(): CombatAction | null {
    const mode = this.combatMode();
    return mode
      ? matchingCombatAction(
          this.combatActions(),
          mode === 'attack' ? this.attackDraft : this.blockDraft,
          mode,
        )
      : null;
  }

  combatDraftEntries(): [number, number][] {
    return [...(this.combatMode() === 'attack' ? this.attackDraft : this.blockDraft)];
  }

  cardName(id: number): string {
    const objects = this.store.state()?.['objects'];
    if (!objects || typeof objects !== 'object') return '#' + id;
    const card = (objects as Record<string, unknown>)[String(id)];
    return card && typeof card === 'object' && 'name' in card && typeof card.name === 'string'
      ? card.name
      : '#' + id;
  }

  selectBattlefieldCard(card: Record<string, unknown>): void {
    const id = card['id'];
    if (typeof id !== 'number') return;
    const mode = this.combatMode();
    if (mode === 'attack' && this.attackTargets(id).length) {
      this.store.selectedCardId.set(null);
      if (this.attackDraft.has(id)) this.attackDraft.delete(id);
      this.selectedCombatCardId = id;
      this.refreshArrowsOnLayout();
      return;
    }
    if (mode === 'block') {
      if (this.blockTargets(id).length) {
        this.store.selectedCardId.set(null);
        if (this.blockDraft.has(id)) this.blockDraft.delete(id);
        this.selectedCombatCardId = id;
        this.refreshArrowsOnLayout();
        return;
      }
      if (
        this.selectedCombatCardId !== null &&
        this.blockTargets(this.selectedCombatCardId).includes(id)
      ) {
        this.blockDraft.set(this.selectedCombatCardId, id);
        this.selectedCombatCardId = null;
        this.refreshArrowsOnLayout();
        return;
      }
    }
    this.store.selectCard(card);
  }

  selectBattlefieldPlayer(seat: number): void {
    if (this.combatMode() === 'attack' && this.selectedCombatCardId !== null) {
      if (this.attackTargets(this.selectedCombatCardId).includes(seat)) {
        this.attackDraft.set(this.selectedCombatCardId, seat);
        this.selectedCombatCardId = null;
        this.refreshArrowsOnLayout();
      }
      return;
    }
    this.clearCombatDraft();
    void this.store.selectSeat(seat);
  }

  clearCombatDraft(): void {
    this.attackDraft.clear();
    this.blockDraft.clear();
    this.selectedCombatCardId = null;
    this.refreshArrowsOnLayout();
  }

  confirmCombat(): void {
    const action = this.combatAction();
    if (!action) return;
    this.clearCombatDraft();
    void this.store.submit(action);
  }

  private refreshCombatArrows(): void {
    const board = document.querySelector('.battlefields');
    if (!(board instanceof HTMLElement)) return;
    const bounds = board.getBoundingClientRect();
    this.boardSize.set({ width: Math.max(1, bounds.width), height: Math.max(1, bounds.height) });
    const arrows: CombatArrow[] = [];
    const point = (element: Element | null): { x: number; y: number } | null => {
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2 - bounds.left,
        y: rect.top + rect.height / 2 - bounds.top,
      };
    };
    const cardPoint = (id: number) => point(board.querySelector(`[data-combat-card-id="${id}"]`));
    const playerPoint = (seat: number) =>
      point(board.querySelector(`[data-combat-seat="${seat}"] .field-heading`));
    const add = (
      from: ReturnType<typeof point>,
      to: ReturnType<typeof point>,
      kind: 'attack' | 'block',
    ) => {
      if (from && to) arrows.push({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, kind });
    };
    const combat = this.store.state()?.['combat'];
    if (this.combatMode() === 'attack') {
      for (const [source, seat] of this.attackDraft)
        add(cardPoint(source), playerPoint(seat), 'attack');
    } else if (
      combat &&
      typeof combat === 'object' &&
      'attackers' in combat &&
      Array.isArray(combat.attackers)
    ) {
      for (const attacker of combat.attackers) {
        if (
          attacker &&
          typeof attacker === 'object' &&
          'object_id' in attacker &&
          'defending_player' in attacker &&
          typeof attacker.object_id === 'number' &&
          typeof attacker.defending_player === 'number'
        )
          add(cardPoint(attacker.object_id), playerPoint(attacker.defending_player), 'attack');
      }
    }
    for (const [blocker, attacker] of this.blockDraft)
      add(cardPoint(blocker), cardPoint(attacker), 'block');
    if (
      combat &&
      typeof combat === 'object' &&
      'blocker_assignments' in combat &&
      combat.blocker_assignments &&
      typeof combat.blocker_assignments === 'object'
    ) {
      for (const [attacker, blockers] of Object.entries(combat.blocker_assignments)) {
        if (!Array.isArray(blockers)) continue;
        for (const blocker of blockers)
          if (typeof blocker === 'number')
            add(cardPoint(blocker), cardPoint(Number(attacker)), 'block');
      }
    }
    this.combatArrows.set(arrows);
  }

  async file(event: Event, kind: 'catalog' | 'decks'): Promise<void> {
    const input = event.target as HTMLInputElement;
    const selected = input.files?.[0];
    if (!selected) return;
    if (kind === 'catalog') await this.store.loadCatalog(selected);
    else await this.store.loadDecks(selected);
    input.value = '';
  }

  create(): void {
    void this.store.create(Number(this.seed), Number(this.firstPlayer));
  }

  pendingEntry(seat = this.store.selectedSeat()): Record<string, unknown> | null {
    const waiting = this.store.state()?.['waiting_for'];
    if (!waiting || typeof waiting !== 'object' || !('data' in waiting)) return null;
    const data = waiting.data;
    if (!data || typeof data !== 'object' || !('pending' in data) || !Array.isArray(data.pending))
      return null;
    return (
      data.pending.find(
        (entry: unknown) =>
          entry !== null && typeof entry === 'object' && 'player' in entry && entry.player === seat,
      ) ?? null
    );
  }

  mulliganSeat(seat: number): void {
    this.bottomSelected.clear();
    void this.store.selectSeat(seat);
  }

  bottomCount(): number | null {
    const phase = this.pendingEntry()?.['phase'];
    return phase &&
      typeof phase === 'object' &&
      'type' in phase &&
      phase.type === 'BottomCards' &&
      'count' in phase &&
      typeof phase.count === 'number'
      ? phase.count
      : null;
  }

  toggleBottom(card: Record<string, unknown>): void {
    if (this.bottomCount() === null || typeof card['id'] !== 'number') return;
    const id = card['id'];
    if (this.bottomSelected.has(id)) this.bottomSelected.delete(id);
    else if (this.bottomSelected.size < this.bottomCount()!) this.bottomSelected.add(id);
  }

  bottomAction(): { type: string; [key: string]: unknown } | null {
    if (this.bottomCount() === null || this.bottomSelected.size !== this.bottomCount()) return null;
    const chosen = [...this.bottomSelected].sort((a, b) => a - b).join(',');
    return (
      (this.store.legal()?.actions ?? []).find((action) => {
        const data = action['data'];
        return (
          action.type === 'SelectCards' &&
          data !== null &&
          typeof data === 'object' &&
          'cards' in data &&
          Array.isArray(data.cards) &&
          [...data.cards].sort((a, b) => a - b).join(',') === chosen
        );
      }) ?? null
    );
  }

  submitMulligan(action: { type: string; [key: string]: unknown }): void {
    this.bottomSelected.clear();
    void this.store.submit(action);
  }

  mulliganActions(): { type: string; [key: string]: unknown }[] {
    const phase = this.pendingEntry()?.['phase'];
    if (!phase || typeof phase !== 'object' || !('type' in phase) || phase.type !== 'Declare')
      return [];
    const seen = new Set<string>();
    return (this.store.legal()?.actions ?? []).filter((action) => {
      if (action.type !== 'MulliganDecision') return false;
      const key = JSON.stringify(action);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  mulliganLabel(action: { type: string; [key: string]: unknown }): string {
    const data = action['data'];
    const raw = data && typeof data === 'object' && 'choice' in data ? data.choice : null;
    const choice =
      raw && typeof raw === 'object'
        ? 'type' in raw
          ? String(raw.type)
          : (Object.keys(raw)[0] ?? '')
        : String(raw ?? '');
    return choice === 'Keep'
      ? 'Manter mão'
      : choice === 'Mulligan'
        ? 'Fazer mulligan'
        : choice || 'Escolha da engine';
  }

  focus(seat: number): void {
    this.focusedSeat = this.focusedSeat === seat ? null : seat;
  }

  zone(seat: number, kind: 'creatures' | 'lands' | 'other'): Record<string, unknown>[] {
    return this.store.battlefield().filter((card) => {
      if (Number(card['controller']) !== seat) return false;
      const types = this.types(card);
      return kind === 'creatures'
        ? types.includes('creature')
        : kind === 'lands'
          ? types.includes('land')
          : !types.includes('creature') && !types.includes('land');
    });
  }

  filteredHand(): Record<string, unknown>[] {
    return this.store.hand().filter((card) => {
      const types = this.types(card);
      return (
        this.handFilter === 'all' ||
        (this.handFilter === 'creatures'
          ? types.includes('creature')
          : this.handFilter === 'lands'
            ? types.includes('land')
            : !types.includes('creature') && !types.includes('land'))
      );
    });
  }

  count(filter: 'all' | 'creatures' | 'lands' | 'other'): number {
    const previous = this.handFilter;
    this.handFilter = filter;
    const count = this.filteredHand().length;
    this.handFilter = previous;
    return count;
  }

  private types(card: Record<string, unknown>): string[] {
    const value = card['card_types'];
    if (
      !value ||
      typeof value !== 'object' ||
      !('core_types' in value) ||
      !Array.isArray(value.core_types)
    )
      return [];
    return value.core_types.map((type: unknown) => String(type).toLowerCase());
  }

  action(value: unknown): void {
    if (typeof value !== 'object' || value === null || !('type' in value)) return;
    void this.store.submit(value as { type: string; [key: string]: unknown });
  }

  label(value: unknown): string {
    if (typeof value !== 'object' || value === null) return String(value);
    const action = value as Record<string, unknown>;
    return typeof action['type'] === 'string' ? action['type'] : 'Ação';
  }

  ngOnDestroy(): void {
    window.removeEventListener('resize', this.refreshArrowsOnLayout);
    document.removeEventListener('scroll', this.refreshArrowsOnLayout, true);
    this.store.dispose();
  }
}
