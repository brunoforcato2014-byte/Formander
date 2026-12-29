/// <reference lib="webworker" />
addEventListener('message', async (event: MessageEvent<{ type: string }>) => {
  if (event.data.type !== 'probe') return;
  postMessage({ type: 'ready' });
  try {
    const url = '/phase/engine_wasm.js';
    const artifact = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (!artifact.ok || !artifact.headers.get('content-type')?.includes('javascript')) {
      postMessage({
        type: 'wasm',
        ok: false,
        detail:
          'Phase WASM ainda não foi compilado. Instale o toolchain do Phase e execute pnpm phase:build.',
      });
      return;
    }
    const engine = await import(/* @vite-ignore */ url);
    await engine.default('/phase/engine_wasm_bg.wasm');
    const result: unknown = engine.ping();
    if (typeof result !== 'string') throw new Error('Resposta inesperada de ping');
    postMessage({ type: 'wasm', ok: true, detail: `Phase respondeu: ${result}` });
  } catch (error) {
    postMessage({
      type: 'wasm',
      ok: false,
      detail: error instanceof Error ? error.message : 'Não foi possível carregar Phase WASM.',
    });
  }
});
