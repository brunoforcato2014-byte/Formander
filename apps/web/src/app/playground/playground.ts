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
