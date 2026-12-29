import { Component, OnDestroy, signal } from '@angular/core';

type ProbeReply = { type: 'ready' } | { type: 'wasm'; ok: boolean; detail: string };

@Component({ selector: 'app-root', imports: [], templateUrl: './app.html', styleUrl: './app.scss' })
export class App implements OnDestroy {
  readonly backend = signal('Verificando');
  readonly backendDetail = signal('');
  readonly workerStatus = signal('Verificando');
  readonly workerDetail = signal('');
  readonly wasm = signal('Verificando');
  readonly wasmDetail = signal('');
  readonly environment = signal(
    `${navigator.userAgent} · ${location.protocol} · ${navigator.language}`,
  );
  private worker?: Worker;

  constructor() {
    this.check();
  }

  async check(): Promise<void> {
    this.backend.set('Verificando');
    this.workerStatus.set('Verificando');
    this.wasm.set('Verificando');
    try {
      const response = await fetch('http://localhost:8787/api/v1/health', { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body: unknown = await response.json();
      if (!body || typeof body !== 'object' || !('status' in body) || body.status !== 'ok')
        throw new Error('Resposta de saúde inválida');
      this.backend.set('Conectado');
      this.backendDetail.set('GET /api/v1/health respondeu com status ok.');
    } catch (error) {
      this.backend.set('Indisponível');
      this.backendDetail.set(error instanceof Error ? error.message : 'Falha desconhecida');
    }
    this.worker?.terminate();
    try {
      this.worker = new Worker(new URL('./engine.worker', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }: MessageEvent<ProbeReply>) => {
        if (data.type === 'ready') {
          this.workerStatus.set('Pronto');
          this.workerDetail.set('Mensagem recebida do worker dedicado.');
        }
        if (data.type === 'wasm') {
          this.wasm.set(data.ok ? 'Carregado' : 'Indisponível');
          this.wasmDetail.set(data.detail);
        }
      };
      this.worker.onerror = () => {
        this.workerStatus.set('Falhou');
        this.workerDetail.set('Falha ao iniciar o worker.');
      };
      this.worker.postMessage({ type: 'probe' });
    } catch (error) {
      this.workerStatus.set('Falhou');
      this.workerDetail.set(error instanceof Error ? error.message : 'Worker não suportado');
      this.wasm.set('Indisponível');
      this.wasmDetail.set('O worker não iniciou.');
    }
  }

  ngOnDestroy(): void {
    this.worker?.terminate();
  }
}
