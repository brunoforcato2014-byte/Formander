import { Component, OnDestroy, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { WorkerEngineClient } from '@formander/engine-adapter';

type ProbeReply = { type: 'ready' };

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnDestroy {
  readonly isPlayground = location.pathname === '/playground';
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
  private engineClient?: WorkerEngineClient;
  private checkGeneration = 0;

  constructor() {
    if (!this.isPlayground) this.check();
  }

  async check(): Promise<void> {
    const generation = ++this.checkGeneration;
    this.backend.set('Verificando');
    this.workerStatus.set('Verificando');
    this.wasm.set('Verificando');
    try {
      const response = await fetch('/api/v1/health', { cache: 'no-store' });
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
    this.engineClient?.shutdown();
    try {
      this.worker = new Worker(new URL('./engine.worker', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }: MessageEvent<ProbeReply>) => {
        if (data.type === 'ready') {
          this.workerStatus.set('Pronto');
          this.workerDetail.set('Mensagem recebida do worker dedicado.');
        }
      };
      this.worker.onerror = () => {
        this.workerStatus.set('Falhou');
        this.workerDetail.set('Falha ao iniciar o worker.');
      };
      this.worker.postMessage({ type: 'probe' });
      this.engineClient = new WorkerEngineClient(this.worker);
      void this.engineClient.initialize().then(
        (info) => {
          if (generation !== this.checkGeneration) return;
          this.wasm.set('Carregado');
          this.wasmDetail.set(
            `Phase respondeu: ${info.ping} · versão ${info.engineVersion} · revisão ${info.sourceRevision.slice(0, 12)}`,
          );
        },
        (error: unknown) => {
          if (generation !== this.checkGeneration) return;
          this.wasm.set('Indisponível');
          this.wasmDetail.set(error instanceof Error ? error.message : 'Falha na engine');
        },
      );
    } catch (error) {
      this.workerStatus.set('Falhou');
      this.workerDetail.set(error instanceof Error ? error.message : 'Worker não suportado');
      this.wasm.set('Indisponível');
      this.wasmDetail.set('O worker não iniciou.');
    }
  }

  ngOnDestroy(): void {
    this.engineClient?.shutdown();
  }
}
