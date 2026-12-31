/// <reference lib="webworker" />
import {
  ENGINE_PROTOCOL_VERSION,
  type EngineCommand,
  type EngineReply,
  type EngineRequest,
} from '@formander/engine-adapter';

interface PhaseBindings {
  default(input: string | Uint8Array): Promise<unknown>;
  ping(): string;
  getFormatRegistry(): unknown;
  load_card_database(data: Uint8Array): number;
  initialize_multiplayer_host_game(
    deckData: unknown,
    seed: number,
    formatConfig: unknown,
    matchConfig: null,
    playerCount: number,
    firstPlayer: number,
    retainedDeckPrintings: boolean,
  ): unknown;
  submit_action(actor: number, action: unknown): unknown;
  get_legal_actions_for_viewer_js(playerId: number): unknown;
  get_viewer_snapshot_js(playerId: number): unknown;
  export_game_state_json(): string;
  resume_multiplayer_host_state(json: string): unknown;
  clear_game_state(): void;
}

let enginePromise: Promise<PhaseBindings> | undefined;
let engineMeta: { sourceRevision: string; engineVersion: string } | undefined;

async function loadEngine(): Promise<PhaseBindings> {
  if (enginePromise) return enginePromise;
  enginePromise = (async () => {
    const url = '/phase/engine_wasm.js';
    const artifact = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (!artifact.ok || !artifact.headers.get('content-type')?.includes('javascript')) {
      throw new Error(
        'Phase WASM ainda não foi compilado. Instale o toolchain do Phase e execute pnpm phase:build.',
      );
    }
    const module: unknown = await import(/* @vite-ignore */ url);
    if (!module || typeof module !== 'object') throw new Error('Bindings WASM inválidos');
    const bindings = module as PhaseBindings;
    for (const name of [
      'default',
      'ping',
      'getFormatRegistry',
      'load_card_database',
      'initialize_multiplayer_host_game',
      'submit_action',
      'get_legal_actions_for_viewer_js',
      'get_viewer_snapshot_js',
      'export_game_state_json',
      'resume_multiplayer_host_state',
      'clear_game_state',
    ] as const) {
      if (typeof bindings[name] !== 'function') throw new Error(`Binding Phase ausente: ${name}`);
    }
    const manifestResponse = await fetch('/phase/manifest.json', { cache: 'no-store' });
    if (!manifestResponse.ok) throw new Error('Manifesto da engine ausente');
    const manifest: unknown = await manifestResponse.json();
    if (
      !record(manifest) ||
      typeof manifest['sourceRevision'] !== 'string' ||
      typeof manifest['engineVersion'] !== 'string'
    )
      throw new Error('Manifesto da engine inválido');
    if (Array.isArray(manifest['parts'])) {
      const parts: Uint8Array[] = [];
      for (const part of manifest['parts']) {
        if (
          !record(part) ||
          typeof part['name'] !== 'string' ||
          !/^engine_wasm_bg\.wasm\.part\d+$/.test(part['name']) ||
          typeof part['sha256'] !== 'string' ||
          typeof part['size'] !== 'number'
        )
          throw new Error('Parte WASM inválida no manifesto');
        const response = await fetch(`/phase/${part['name']}`, { cache: 'no-store' });
        if (!response.ok) throw new Error(`Parte WASM indisponível: ${part['name']}`);
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.byteLength !== part['size'])
          throw new Error(`Tamanho WASM incorreto: ${part['name']}`);
        const digest = await crypto.subtle.digest('SHA-256', bytes);
        const hash = [...new Uint8Array(digest)]
          .map((value) => value.toString(16).padStart(2, '0'))
          .join('');
        if (hash !== part['sha256']) throw new Error(`Hash WASM incorreto: ${part['name']}`);
        parts.push(bytes);
      }
      const joined = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
      let offset = 0;
      for (const part of parts) {
        joined.set(part, offset);
        offset += part.byteLength;
      }
      const fullDigest = await crypto.subtle.digest('SHA-256', joined);
      const fullHash = [...new Uint8Array(fullDigest)]
        .map((value) => value.toString(16).padStart(2, '0'))
        .join('');
      if (fullHash !== (manifest['files'] as Record<string, unknown>)?.['engine_wasm_bg.wasm'])
        throw new Error('Hash WASM completo incorreto');
      await bindings.default(joined);
    } else {
      await bindings.default('/phase/engine_wasm_bg.wasm');
    }
    engineMeta = {
      sourceRevision: manifest['sourceRevision'],
      engineVersion: manifest['engineVersion'],
    };
    return bindings;
  })();
  try {
    return await enginePromise;
  } catch (error) {
    enginePromise = undefined;
    throw error;
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function seat(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 4;
}

async function run(command: EngineCommand): Promise<unknown> {
  if (!record(command) || typeof command.type !== 'string')
    throw new Error('Invalid engine command');
  const engine = await loadEngine();
  switch (command.type) {
    case 'initialize':
      if (!engineMeta) throw new Error('Manifesto da engine ausente');
      return { ping: engine.ping(), ...engineMeta };
    case 'getFormatRegistry':
      return engine.getFormatRegistry();
    case 'loadCardDatabase':
      if (!(command.data instanceof Uint8Array) || command.data.byteLength === 0)
        throw new Error('Invalid card database');
      return engine.load_card_database(command.data);
    case 'createGame': {
      const config = command.config;
      if (
        !record(config) ||
        !record(config.deckData) ||
        !record(config.formatConfig) ||
        config.playerCount !== 4 ||
        !seat(config.firstPlayer) ||
        !Number.isSafeInteger(config.seed)
      )
        throw new Error('Invalid game config');
      const result = engine.initialize_multiplayer_host_game(
        config.deckData,
        config.seed,
        config.formatConfig,
        null,
        4,
        config.firstPlayer,
        false,
      );
      if (!record(result) || result['error'] === true)
        throw new Error(
          record(result) && Array.isArray(result['reasons'])
            ? result['reasons'].join('; ')
            : 'Phase refused game initialization',
        );
      return result;
    }
    case 'submitAction': {
      if (
        !seat(command.playerId) ||
        !record(command.action) ||
        typeof command.action.type !== 'string'
      )
        throw new Error('Invalid action request');
      const result = engine.submit_action(command.playerId, command.action);
      if (typeof result === 'string') throw new Error(result);
      if (!record(result)) throw new Error('Invalid action response from Phase');
      if (result['status'] === 'rejected')
        throw new Error(`Phase rejected the action: ${JSON.stringify(result['rejection'] ?? {})}`);
      return result;
    }
    case 'getLegalActions': {
      if (!seat(command.playerId)) throw new Error('Invalid player seat');
      const result = engine.get_legal_actions_for_viewer_js(command.playerId);
      if (!record(result) || !Array.isArray(result['actions']))
        throw new Error('Invalid legal actions response');
      return result;
    }
    case 'getPlayerView': {
      if (!seat(command.playerId)) throw new Error('Invalid player seat');
      const result = engine.get_viewer_snapshot_js(command.playerId);
      if (!record(result)) throw new Error('Invalid viewer snapshot');
      return result;
    }
    case 'serialize':
      return engine.export_game_state_json();
    case 'restore': {
      if (typeof command.checkpoint !== 'string' || !command.checkpoint)
        throw new Error('Invalid checkpoint');
      return engine.resume_multiplayer_host_state(command.checkpoint);
    }
    case 'dispose':
      engine.clear_game_state();
      return null;
    default:
      throw new Error('Unsupported engine command');
  }
}

let queue = Promise.resolve();
addEventListener('message', (event: MessageEvent<unknown>) => {
  const message = event.data;
  if (record(message) && message['type'] === 'probe') {
    postMessage({ type: 'ready' });
    return;
  }
  if (
    !record(message) ||
    message['protocolVersion'] !== ENGINE_PROTOCOL_VERSION ||
    !Number.isSafeInteger(message['id']) ||
    !record(message['command'])
  )
    return;
  const request = message as unknown as EngineRequest;
  queue = queue.then(async () => {
    let reply: EngineReply;
    try {
      reply = {
        protocolVersion: ENGINE_PROTOCOL_VERSION,
        id: request.id,
        ok: true,
        result: await run(request.command),
      };
    } catch (error) {
      reply = {
        protocolVersion: ENGINE_PROTOCOL_VERSION,
        id: request.id,
        ok: false,
        error: error instanceof Error ? error.message : 'Engine command failed',
      };
    }
    postMessage(reply);
  });
});
