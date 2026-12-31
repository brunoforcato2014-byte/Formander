import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { PlaygroundStore } from './playground.store';
import { CardTile } from './card-tile';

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

  ngOnInit(): void {
    if (this.staging) void this.store.loadBundledFixture();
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
    this.store.dispose();
  }
}
