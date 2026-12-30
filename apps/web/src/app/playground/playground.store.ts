import { Injectable, computed, signal } from '@angular/core';
import {
  WorkerEngineClient,
  type EngineInfo,
  type GameConfig,
  type LegalActions,
} from '@formander/engine-adapter';

type Stage =
  | 'NOT INITIALIZED'
  | 'LOADING WASM'
  | 'LOADING CARD DATABASE'
  | 'READY'
  | 'CREATING GAME'
  | 'RUNNING'
  | 'ERROR';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

@Injectable()
export class PlaygroundStore {
  readonly stage = signal<Stage>('NOT INITIALIZED');
  readonly error = signal('');
  readonly busy = signal(false);
  readonly info = signal<EngineInfo | null>(null);
  readonly profile = signal('unknown');
  readonly catalogCount = signal<number | null>(null);
  readonly deckName = signal('');
  readonly deckData = signal<Record<string, unknown> | null>(null);
  readonly selectedSeat = signal(0);
  readonly view = signal<Record<string, unknown> | null>(null);
  readonly legal = signal<LegalActions | null>(null);
  readonly distinctActions = computed(() => {
    const seen = new Set<string>();
    return (this.legal()?.actions ?? []).filter((action) => {
      const key = JSON.stringify(action);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });
  readonly checkpoint = signal<string | null>(null);
  readonly lastMs = signal<number | null>(null);
  readonly log = signal<string[]>([]);
  readonly state = computed(() => {
    const envelope = this.view()?.['state'];
    return record(envelope) && record(envelope['state']) ? envelope['state'] : null;
  });
  readonly players = computed(() => {
    const value = this.state()?.['players'];
    return Array.isArray(value) ? value.filter(record) : [];
  });
  readonly hand = computed(() => this.cards(this.players()[this.selectedSeat()]?.['hand']));
  readonly commanders = computed(() => this.cards(this.state()?.['command_zone']));
  readonly battlefield = computed(() => this.cards(this.state()?.['battlefield']));
  readonly stack = computed(() =>
    Array.isArray(this.state()?.['stack']) ? (this.state()!['stack'] as unknown[]) : [],
  );

  cards(ids: unknown): Record<string, unknown>[] {
    const objects = this.state()?.['objects'];
    if (!Array.isArray(ids) || !record(objects)) return [];
    return ids.map((id) => objects[String(id)]).filter(record);
  }

  private client: WorkerEngineClient | null = null;
  private catalogBytes: Uint8Array | null = null;
  private commanderConfig: Record<string, unknown> | null = null;

  private note(message: string): void {
    this.log.update((rows) => [
      ...rows.slice(-79),
      `${new Date().toLocaleTimeString()} · ${message}`,
    ]);
  }

  private async operation<T>(label: string, work: () => Promise<T>): Promise<T | undefined> {
    if (this.busy()) return undefined;
    this.busy.set(true);
    this.error.set('');
    const started = performance.now();
    try {
      const result = await work();
      this.lastMs.set(Math.round(performance.now() - started));
      this.note(`${label}: concluído em ${this.lastMs()} ms`);
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha desconhecida';
      this.error.set(message);
      if (!message.startsWith('Phase rejected the action:')) this.stage.set('ERROR');
      this.note(`${label}: falhou (${message})`);
      return undefined;
    } finally {
      this.busy.set(false);
    }
  }

  private newClient(): WorkerEngineClient {
    const worker = new Worker(new URL('../engine.worker', import.meta.url), { type: 'module' });
    return new WorkerEngineClient(worker);
  }

  async initialize(): Promise<void> {
    await this.operation('Inicialização', async () => {
      this.client?.shutdown();
      this.stage.set('LOADING WASM');
      this.view.set(null);
      this.legal.set(null);
      this.catalogCount.set(null);
      this.client = this.newClient();
      const info = await this.client.initialize();
      this.info.set(info);
      const registry = await this.client.getFormatRegistry();
      const commander = registry.find((entry) => entry['format'] === 'Commander');
      if (!commander || !record(commander['default_config']))
        throw new Error('Commander ausente no registro de formatos do Phase');
      this.commanderConfig = commander['default_config'];
      const manifest = await fetch('/phase/manifest.json', { cache: 'no-store' });
      if (manifest.ok) {
        const data: unknown = await manifest.json();
        if (record(data) && typeof data['profile'] === 'string') this.profile.set(data['profile']);
      }
      this.stage.set('READY');
      this.note(
        `Phase ${info.engineVersion} · ${info.sourceRevision.slice(0, 12)} · ${this.profile()}`,
      );
    });
  }

  async loadCatalog(file: File): Promise<void> {
    await this.operation('Base de cartas', async () => {
      if (!this.client) throw new Error('Inicialize o WASM primeiro');
      if (this.stage() !== 'READY') throw new Error('Carregue a base antes de criar a partida');
      this.stage.set('LOADING CARD DATABASE');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const count = await this.client.loadCardDatabase(bytes);
      this.catalogBytes = bytes;
      this.catalogCount.set(count);
      this.stage.set('READY');
      this.note(`${file.name}: ${count} cartas carregadas`);
    });
  }

  async loadDecks(file: File): Promise<void> {
    await this.operation('Decks de diagnóstico', async () => {
      const value: unknown = JSON.parse(await file.text());
      if (
        !record(value) ||
        !record(value['player']) ||
        !record(value['opponent']) ||
        !Array.isArray(value['ai_decks']) ||
        value['ai_decks'].length !== 2 ||
        !value['ai_decks'].every(record)
      )
        throw new Error(
          'Esperado DeckList do Phase: player, opponent e ai_decks com dois assentos',
        );
      this.deckData.set(value);
      this.deckName.set(file.name);
    });
  }

  async create(seed: number, firstPlayer: number): Promise<void> {
    await this.operation('Criar partida', async () => {
      if (!this.client || !this.commanderConfig || !this.deckData() || !this.catalogCount())
        throw new Error('Inicialize o WASM e carregue catálogo e quatro decks');
      if (this.stage() !== 'READY')
        throw new Error('Reinicie o worker antes de criar outra partida');
      this.stage.set('CREATING GAME');
      const config: GameConfig = {
        deckData: this.deckData()!,
        formatConfig: this.commanderConfig,
        seed,
        playerCount: 4,
        firstPlayer: firstPlayer as 0 | 1 | 2 | 3,
      };
      await this.client.createGame(config);
      this.stage.set('RUNNING');
      await this.refresh();
    });
  }

  async selectSeat(seat: number): Promise<void> {
    if (this.busy() || !Number.isInteger(seat) || seat < 0 || seat > 3) return;
    this.view.set(null);
    this.legal.set(null);
    this.selectedSeat.set(seat);
    if (this.stage() === 'RUNNING')
      await this.operation('Trocar perspectiva', () => this.refresh());
  }

  private async refresh(): Promise<void> {
    if (!this.client) throw new Error('Worker indisponível');
    const seat = this.selectedSeat();
    const view = await this.client.getPlayerView(seat);
    const legal = await this.client.getLegalActions(seat);
    this.view.set(view);
    this.legal.set(legal);
  }

  async submit(action: { type: string; [key: string]: unknown }): Promise<void> {
    await this.operation(`Ação ${action.type}`, async () => {
      if (!this.client || this.stage() !== 'RUNNING') throw new Error('Partida indisponível');
      await this.client.submitAction(this.selectedSeat(), action);
      await this.refresh();
    });
  }

  async save(): Promise<void> {
    await this.operation('Checkpoint privado', async () => {
      if (!this.client || this.stage() !== 'RUNNING') throw new Error('Partida indisponível');
      const checkpoint = await this.client.serialize();
      this.checkpoint.set(checkpoint);
      this.note(`Checkpoint mantido apenas na memória desta aba: ${checkpoint.length} caracteres`);
    });
  }

  async restore(): Promise<void> {
    await this.operation('Restaurar em novo worker', async () => {
      if (!this.checkpoint() || !this.catalogBytes)
        throw new Error('Checkpoint ou catálogo ausente');
      this.client?.shutdown();
      this.client = this.newClient();
      await this.client.initialize();
      await this.client.loadCardDatabase(this.catalogBytes);
      await this.client.restore(this.checkpoint()!);
      this.stage.set('RUNNING');
      await this.refresh();
    });
  }

  reset(): void {
    this.client?.shutdown();
    this.client = null;
    this.stage.set('NOT INITIALIZED');
    this.info.set(null);
    this.profile.set('unknown');
    this.view.set(null);
    this.legal.set(null);
    this.catalogCount.set(null);
    this.catalogBytes = null;
    this.checkpoint.set(null);
    this.note('Worker encerrado');
  }

  dispose(): void {
    this.client?.shutdown();
  }
}
