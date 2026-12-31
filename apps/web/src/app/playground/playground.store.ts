import { Injectable, computed, signal } from '@angular/core';
import {
  WorkerEngineClient,
  type EngineInfo,
  type GameConfig,
  type LegalActions,
} from '@formander/engine-adapter';
import { decisionSeat, prioritySeat, progressKey, solePriorityPass } from './smart-pass';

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
  readonly selectedCardId = signal<number | null>(null);
  readonly selectedCard = computed(() => {
    const id = this.selectedCardId();
    const objects = this.state()?.['objects'];
    return id !== null && record(objects) && record(objects[String(id)])
      ? (objects[String(id)] as Record<string, unknown>)
      : null;
  });
  readonly cardActions = computed(() => {
    const id = this.selectedCardId();
    if (id === null) return [];
    const legal = this.legal();
    if (!legal) return [];
    const grouped = legal.legalActionsByObject?.[String(id)];
    if (grouped?.length) return grouped;
    // The pinned WASM build predates object grouping. PlayLand's object_id is
    // the source card, as defined by Phase's GameAction::source_object().
    return legal.actions.filter(
      (action) =>
        action.type === 'PlayLand' && record(action['data']) && action['data']['object_id'] === id,
    );
  });
  readonly distinctActions = computed(() => {
    const seen = new Set<string>();
    return (this.legal()?.actions ?? []).filter((action) => {
      const key = JSON.stringify(action);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });
  readonly passAction = computed(() =>
    this.distinctActions().find((action) => action.type === 'PassPriority'),
  );
  readonly checkpoint = signal<string | null>(null);
  readonly lastMs = signal<number | null>(null);
  readonly log = signal<string[]>([]);
  readonly smartAutoPass = signal(false);
  readonly autoFollow = signal(true);
  readonly autoRunning = signal(false);
  readonly autoReason = signal('Full Control: todas as ações são manuais.');
  readonly autoPassLimit = signal(24);
  readonly automaticPasses = signal(0);
  readonly manualActions = signal(0);
  readonly state = computed(() => {
    const envelope = this.view()?.['state'];
    return record(envelope) && record(envelope['state']) ? envelope['state'] : null;
  });
  readonly players = computed(() => {
    const value = this.state()?.['players'];
    return Array.isArray(value) ? value.filter(record) : [];
  });
  readonly activeSeat = computed(() => this.seatNumber(this.state()?.['active_player']));
  readonly prioritySeat = computed(() => prioritySeat(this.state()));
  readonly responsibleSeat = computed(() => decisionSeat(this.state()));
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

  private seatNumber(value: unknown): number | null {
    return Number.isInteger(value) && Number(value) >= 0 && Number(value) < 4
      ? Number(value)
      : null;
  }

  selectCard(card: Record<string, unknown>): void {
    const id = card['id'];
    if (typeof id === 'number' && Number.isSafeInteger(id)) this.selectedCardId.set(id);
  }

  async submitCardAction(action: { type: string; [key: string]: unknown }): Promise<void> {
    const { interactionActionId: _id, ...gameAction } = action;
    await this.submit(gameAction);
  }

  private client: WorkerEngineClient | null = null;
  private catalogBytes: Uint8Array | null = null;
  private commanderConfig: Record<string, unknown> | null = null;
  private autoCancel = false;
  private autoTask: Promise<void> | null = null;
  private pendingAutoStart = false;

  private stateFrom(view: Record<string, unknown> | null): Record<string, unknown> | null {
    const envelope = view?.['state'];
    return record(envelope) && record(envelope['state']) ? envelope['state'] : null;
  }

  private revisionFrom(view: Record<string, unknown> | null): unknown {
    const envelope = view?.['state'];
    return record(envelope) && record(envelope['derived'])
      ? envelope['derived']['state_revision']
      : null;
  }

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
      if (this.pendingAutoStart) {
        this.pendingAutoStart = false;
        queueMicrotask(() => void this.runAutoPass());
      }
    }
  }

  private newClient(): WorkerEngineClient {
    const worker = new Worker(new URL('../engine.worker', import.meta.url), { type: 'module' });
    return new WorkerEngineClient(worker);
  }

  async initialize(): Promise<void> {
    await this.pauseAutomation('Inicialização solicitada');
    await this.operation('Inicialização', async () => {
      this.client?.shutdown();
      this.stage.set('LOADING WASM');
      this.view.set(null);
      this.legal.set(null);
      this.selectedCardId.set(null);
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

  async loadBundledFixture(): Promise<void> {
    await this.initialize();
    if (this.stage() !== 'READY') return;
    for (const [name, kind] of [
      ['cards.json', 'catalog'],
      ['decks.json', 'decks'],
    ] as const) {
      const response = await fetch(`/playground-fixture/${name}`, { cache: 'no-store' });
      if (!response.ok) {
        this.error.set(`Fixture de staging indisponível: ${name}`);
        return;
      }
      const file = new File([await response.blob()], name, { type: 'application/json' });
      if (kind === 'catalog') await this.loadCatalog(file);
      else await this.loadDecks(file);
      if (this.error()) return;
    }
  }

  async create(seed: number, firstPlayer: number): Promise<void> {
    const created = await this.operation('Criar partida', async () => {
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
      return true;
    });
    if (created) void this.runAutoPass();
  }

  async selectSeat(seat: number): Promise<void> {
    if (this.busy() || !Number.isInteger(seat) || seat < 0 || seat > 3) return;
    this.view.set(null);
    this.legal.set(null);
    this.selectedCardId.set(null);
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
    const applied = await this.operation(`Ação ${action.type}`, async () => {
      if (!this.client || this.stage() !== 'RUNNING') throw new Error('Partida indisponível');
      await this.client.submitAction(this.selectedSeat(), action);
      this.manualActions.update((count) => count + 1);
      await this.refresh();
      if (this.autoFollow() && !this.smartAutoPass()) await this.follow(this.view());
      return true;
    });
    if (applied) void this.runAutoPass();
  }

  setSmartAutoPass(enabled: boolean): void {
    this.smartAutoPass.set(enabled);
    if (enabled) {
      this.autoReason.set('Smart Auto-Pass habilitado.');
      if (this.busy()) this.pendingAutoStart = true;
      else void this.runAutoPass();
    } else {
      this.pendingAutoStart = false;
      this.stopAutoPass('Full Control selecionado');
    }
  }

  setAutoPassLimit(value: number): void {
    if (Number.isInteger(value)) this.autoPassLimit.set(Math.max(1, Math.min(100, value)));
  }

  stopAutoPass(reason = 'Interrompido pelo usuário'): void {
    this.autoCancel = true;
    this.pendingAutoStart = false;
    this.autoReason.set(reason);
    if (this.autoRunning()) this.note(`[STOP] ${reason}`);
  }

  private async pauseAutomation(reason: string): Promise<void> {
    this.stopAutoPass(reason);
    if (this.autoTask) await this.autoTask;
  }

  private async follow(view: Record<string, unknown> | null): Promise<void> {
    if (!this.autoFollow() || !this.client) return;
    const seat = decisionSeat(this.stateFrom(view));
    if (seat === null || seat === this.selectedSeat()) return;
    this.view.set(null);
    this.legal.set(null);
    this.selectedCardId.set(null);
    this.selectedSeat.set(seat);
    await this.refresh();
  }

  runAutoPass(): Promise<void> {
    if (
      !this.smartAutoPass() ||
      this.autoRunning() ||
      this.busy() ||
      this.stage() !== 'RUNNING' ||
      !this.client
    )
      return Promise.resolve();
    this.autoCancel = false;
    this.autoRunning.set(true);
    this.busy.set(true);
    const task = this.autoPassLoop();
    this.autoTask = task.finally(() => {
      this.autoRunning.set(false);
      this.busy.set(false);
      this.autoTask = null;
    });
    return this.autoTask;
  }

  private async autoPassLoop(): Promise<void> {
    let currentView = this.view();
    let reason = 'Aguardando ação manual';
    try {
      if (!this.client || !currentView) return;
      const startTurn = this.stateFrom(currentView)?.['turn_number'];
      for (let step = 0; step < this.autoPassLimit(); step++) {
        if (this.autoCancel || !this.smartAutoPass()) {
          reason = this.autoReason();
          break;
        }
        const state = this.stateFrom(currentView);
        if (record(state?.['waiting_for']) && state['waiting_for']['type'] === 'GameOver') {
          reason = 'Partida encerrada';
          break;
        }
        const actor = prioritySeat(state);
        if (actor === null) {
          reason = 'Decisão obrigatória ou estado de prioridade desconhecido';
          break;
        }
        const actorView =
          actor === this.selectedSeat() ? currentView : await this.client.getPlayerView(actor);
        const legal = await this.client.getLegalActions(actor);
        if (actor === this.selectedSeat()) {
          this.view.set(actorView);
          this.legal.set(legal);
        }
        if (this.autoCancel) {
          reason = this.autoReason();
          break;
        }
        const pass = solePriorityPass(legal.actions);
        if (!pass) {
          reason =
            legal.actions.length === 0
              ? `P${actor + 1}: nenhuma ação legal retornada`
              : `P${actor + 1}: outras ações disponíveis`;
          currentView = actorView;
          break;
        }
        const before = progressKey(this.stateFrom(actorView), this.revisionFrom(actorView));
        await this.client.submitAction(actor, pass);
        this.automaticPasses.update((count) => count + 1);
        this.note(`[AUTO] P${actor + 1} passou prioridade`);
        currentView = await this.client.getPlayerView(actor);
        if (progressKey(this.stateFrom(currentView), this.revisionFrom(currentView)) === before) {
          reason = 'Passagem sem progresso observável';
          break;
        }
        await this.refresh();
        if (this.stateFrom(currentView)?.['turn_number'] !== startTurn) {
          reason = 'Mudança de turno; retome manualmente';
          break;
        }
        if (step % 3 === 2) await new Promise<void>((resolve) => setTimeout(resolve, 0));
        if (step === this.autoPassLimit() - 1)
          reason = `Limite de ${this.autoPassLimit()} passes atingido`;
      }
      await this.follow(currentView);
    } catch (error) {
      reason = error instanceof Error ? error.message : 'Falha na automação';
      this.error.set(reason);
      this.stage.set('ERROR');
    } finally {
      this.autoReason.set(reason);
      this.note(`[WAIT] ${reason}`);
    }
  }

  async save(): Promise<void> {
    await this.pauseAutomation('Checkpoint solicitado');
    await this.operation('Checkpoint privado', async () => {
      if (!this.client || this.stage() !== 'RUNNING') throw new Error('Partida indisponível');
      const checkpoint = await this.client.serialize();
      this.checkpoint.set(checkpoint);
      this.note(`Checkpoint mantido apenas na memória desta aba: ${checkpoint.length} caracteres`);
    });
  }

  async restore(): Promise<void> {
    await this.pauseAutomation('Restauração solicitada');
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

  async reset(): Promise<void> {
    await this.pauseAutomation('Worker encerrado');
    this.client?.shutdown();
    this.client = null;
    this.stage.set('NOT INITIALIZED');
    this.info.set(null);
    this.profile.set('unknown');
    this.view.set(null);
    this.legal.set(null);
    this.catalogCount.set(null);
    this.selectedCardId.set(null);
    this.catalogBytes = null;
    this.checkpoint.set(null);
    this.note('Worker encerrado');
  }

  dispose(): void {
    this.stopAutoPass('Playground fechado');
    this.client?.shutdown();
  }
}
