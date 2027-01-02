# Formander — Especificação de produto e arquitetura técnica

**Versão:** 0.2 • **Data:** 30/12/2026 • **Status:** fundação e pipeline validados; viabilidade da engine em andamento (NO-GO para multiplayer)
**Nome:** Formander

> Adendo de implementação: o Engine Playground local em `/playground` foi adicionado como ferramenta de validação parcial. A documentação e a evidência executada estão em `docs/engine/playground.md`. Os gates de multiplayer desta especificação permanecem independentes.
> Etapa 02.2.1 parcial: o Playground local oferece Smart Auto-Pass conservador, Full Control, Auto-Follow e ação contextual de terreno. Mana, conjuração e combate ainda exigem evidência; o gate multiplayer segue NO-GO.
**Público:** Bruno Forcato e seu grupo de amigos  
**Formato inicial:** Commander casual, 4 lugares, partidas privadas, navegador mobile e desktop.

> Referência de produto e arquitetura para o projeto Formander e para agentes de desenvolvimento. Esta revisão preserva os requisitos da v0.1, incorpora a decisão de manter uma engine Rust própria derivada do Phase e registra a auditoria do GitHub de 30/12/2026. O arquivo do repositório `SPEC.md` deve ser sincronizado com esta revisão em uma alteração revisável. As propostas de interfaces, metas e regras de produto não são provas de implementação. Em caso de divergência entre este retrato e o código, verificar o commit atual, os ADRs e as evidências do CI.

## 0. Continuidade do projeto — ler primeiro

**Próxima tarefa: Prompt 02.1 — Consolidação da Formander Engine e validação de Commander.** Não iniciar o multiplayer ainda. Não recriar o monorepo nem repetir a instalação de todas as ferramentas sem verificar o estado atual. A fundação é funcional como diagnóstico; o produto ainda não é jogável.

| Referência | Estado confirmado na auditoria de 30/12/2026 |
|---|---|
| Repositório | [brunoforcato2014-byte/Formander](https://github.com/brunoforcato2014-byte/Formander), público; as partidas continuam privadas |
| Branch padrão / desenvolvimento | `master` / `develop` |
| Branch de trabalho | [`feature/formander-engine`](https://github.com/brunoforcato2014-byte/Formander/tree/feature/formander-engine) |
| HEAD auditado | [`11fe1433093e2701eeda0bd0c0546f1894ba7855`](https://github.com/brunoforcato2014-byte/Formander/commit/11fe1433093e2701eeda0bd0c0546f1894ba7855), atualização de documentação |
| Commit efetivamente testado pelo pipeline de engine | `907329859a0c300ef0859c29ed7b449f595cf0e0` |
| Phase de referência | `vendor/phase`, revisão `9de77673d732be407e80cacb187ed195abd94abc`, versão 0.153.0 |
| CI de engine | [Run 52747247923](https://github.com/brunoforcato2014-byte/Formander/actions/runs/52747247923): quatro jobs aprovados; duração total 24m19s |
| Decisão técnica vigente | [ADR-002](https://github.com/brunoforcato2014-byte/Formander/blob/feature/formander-engine/docs/adr/002-formander-engine.md): engine Rust própria, derivada após validação |
| Gate vigente | [Relatório de viabilidade](https://github.com/brunoforcato2014-byte/Formander/blob/feature/formander-engine/docs/engine/feasibility-report.md): NO-GO para gameplay multiplayer |

### 0.1 O que já foi entregue
- Fundação: monorepo pnpm, Angular standalone, Worker Cloudflare local, Durable Object SQLite com WebSocket de diagnóstico, endpoints health/version, GitHub Actions, documentação, lockfile e submodule fixado.
- Adaptador host-only `packages/engine-adapter/src/index.ts` e `WorkerEngineClient`; worker dedicado com fila de comandos, IDs, timeout, carregamento dos bindings e verificações básicas. A interface e operações existem, mas só a inicialização/ping foi validada em navegador.
- CI corrigido para `master`/`develop` (CI geral) e `feature/formander-engine` (pipeline de engine); proxy de API local, validação de origem do WebSocket de diagnóstico; nenhuma autenticação de sala definitiva.
- Pipeline de engine com Ubuntu 24.04, cache Cargo/wasm-bindgen, concurrency, jobs `rust-tests`, `wasm-dev`, `wasm-prod`, `browser`, artefatos versionados por manifesto e build apenas do `engine-wasm`. O draft não é compilado nesse pipeline. O ganho efetivo do cache em builds quentes ainda não foi medido.
- Build Rust e WASM dev/release aprovado; Angular e Playwright aprovados com o artefato **de desenvolvimento**. O build release foi gerado, mas ainda não testado no browser.
- Não há versão Rust própria importada em `packages/engine` ainda. O runtime continua usando o Phase fixado. Nenhum deploy ou recurso Cloudflare adicional foi autorizado nesta etapa.

### 0.2 Evidências de regras e lacunas
| Cenário | Evidência atual | Situação |
|---|---|---|
| Quatro assentos distintos e 40 de vida | Probe Rust com `GameScenario::new_with_format(FormatConfig::commander(), 4, 42)` | Aprovado em fixture sintética, não partida real |
| Prioridade e checkpoint | Passagem de prioridade, captura `PersistedGameState`, restauração e continuação | Básico aprovado; R04/R24 completos pendentes |
| Privacidade da mão | Carta sentinela em P1, ausente nas projeções dos três demais assentos, presente na do dono | Básico aprovado; biblioteca, logs, choices e payload WASM pendentes |
| Aether Gale | Teste original `aether_gale_returns_every_target_after_commander_replacement_choices` | Aprovado; não substitui R05/R15/R26 |
| WASM em Chromium | `tests/e2e/engine-wasm.spec.ts`: carregamento real no Web Worker, ping e versão | Aprovado com wasm-dev; nenhuma partida inicializada |
| R03/R04/R05/R13/R15/R16/R19/R20/R24/R26 | Matriz crítica de mulligan, prioridade, pilha, combate, privacidade, comandantes, concessão e restore | Parcial ou não executado; ver seção 12 |
| Android/Poco, latência, memória, decks da turma | Não medidos/validados | Pendente |

### 0.3 Próxima conversa / Prompt 02.1
Usar esta revisão e a branch de trabalho como ponto de partida. Primeiro conferir se houve novos commits ou execuções. O objetivo é fechar os testes críticos (não apenas ping), amadurecer a fronteira TypeScript/WASM, validar o release e, somente após o gate, incorporar a engine Rust ao monorepo sob nossa manutenção. O plano detalhado e as condições de aceite estão na seção 13. Preservar os resultados anteriores e não declarar uma funcionalidade aprovada sem evidência. Não fazer merge em `master`, deploy, novas despesas ou criar repositório remoto sem autorização.

### 0.4 Histórico de revisões
| Versão | Data | Mudança |
|---|---|---|
| 0.1 | 29/12/2026 | Proposta original: produto, regras, arquitetura host WASM/relay e matriz de testes |
| 0.2 | 30/12/2026 | Nome Formander, engine própria derivada do Phase, fundação existente, resultados de CI, métricas de build e roteiro 02.1 |

---

## 1. O que estamos construindo

Um cliente web privado para jogar Commander com amigos, com interface própria, leve, confortável no celular e regras automatizadas. A referência de experiência é a conveniência de uma mesa virtual com foco no jogador, ações rápidas, navegação entre oponentes e quatro lugares. Não recriar o código, a interface visual exata, os modelos, os assets, o protocolo ou a lógica proprietária do Manafold; nenhuma engenharia reversa, extração de bundles ou scraping do jogo.

A base técnica será a **Formander Engine**, uma versão própria em Rust derivada do projeto open source [Phase](https://github.com/phase-rs/phase), aproveitando a engine de regras, o parser de habilidades, a base de cartas e, posteriormente, os bots. Até a aprovação dos testes de viabilidade, utilizamos o Phase original fixado como referência executável; a cópia mantida por nós ainda não foi criada. O frontend e o transporte serão nossos, sem depender do cliente React do Phase. O Phase publica uma versão web que já foi experimentada pelo Bruno e funcionou bem na experiência inicial; isso não prova, por si só, cobertura de todas as cartas ou recuperação de uma mesa de quatro jogadores.

### Princípios
- **Commander primeiro:** não diluir o projeto tentando suportar todos os formatos.
- **Mobile-first real:** vertical usável desde o primeiro protótipo; paisagem e PC adaptados, não simplesmente reduzidos.
- **Regras corretas antes de efeitos visuais:** a engine decide; a UI representa e recebe decisões.
- **Quase zero infraestrutura ociosa:** executar a engine WASM no anfitrião; Cloudflare para autenticação simples, salas, sincronização e persistência seletiva.
- **Jogar com amigos, não competir por ranking:** explicitar o modelo de confiança do anfitrião.
- **Sem automação falsa:** carta não suportada deve ser sinalizada, nunca funcionar silenciosamente pela metade.
- **Autonomia sem reescrever o motor:** manter código Rust próprio derivado do Phase após o gate, preservar proveniência e licenças e incorporar correções upstream seletivamente; não depender de atualizações da branch principal do Phase.
- **Começar pequeno, expandir conscientemente:** toda feature precisa demonstrar que melhora a partida.

### Definição do produto
| Prioridade | Entrega |
|---|---|
| P0 — prova técnica | WASM num Web Worker + quatro jogadores + verificações de regras, compatibilidade de deck, projeções privadas e save/restore |
| P1 — MVP privado | Lobby por convite, deck importado, partida humana 4 lugares, decisões obrigatórias, reconexão, resultado, rematch, UI mobile original |
| P2 — qualidade | Suporte robusto a mais habilidades, tutorial contextual, filtros e deck builder melhorado, bots opcionais, histórico, ajustes de desempenho |
| P3 — expansão | Host migration segura, servidor dedicado opcional, espectador autorizado, ferramentas de replay, variantes Rule Zero, voz ou apps nativos |

Fora de escopo inicial: monetização, matchmaking público, ranking, economia de cartas, draft, colecionáveis, 3D obrigatório, chat de voz, loja, preços de mercado, integração total com Magic-Collection, editor arbitrário de regras e automação de todos os decks já publicados. Não há compromisso de lançar publicamente.

---

## 2. Fontes de verdade e metodologia de regras

A documentação oficial da Wizards tem precedência sobre inferências do parser, descrições simplificadas e comportamento observado em outros clientes. Implementar a interpretação da engine conforme o documento de regras vigente, nunca por imitação de outro jogo.

1. [Comprehensive Rules — regras completas e arquivos oficiais](https://magic.wizards.com/en/rules). Fixar localmente a data/versão e hash do arquivo usado nos testes.
2. [Regras do formato Commander](https://magic.wizards.com/en/formats/commander) e [versão PT-BR](https://magic.wizards.com/pt-BR/formats/commander).
3. [Lista de banidos/restritos](https://magic.wizards.com/en/banned-restricted-list).
4. [Atualização de Commander de 14/12/2026](https://magic.wizards.com/en/news/announcements/commander-banned-and-restricted-december-14-2026) e [atualização de brackets da mesma data](https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026). Não congelar as listas no código: mudanças recentes demonstram a necessidade de atualização.
5. Texto Oracle e rulings individuais, disponíveis via fontes de dados autorizadas; para exceções, consultar [Gatherer](https://gatherer.wizards.com/) e Scryfall.
6. [Phase README e arquitetura](https://github.com/phase-rs/phase), [contribuição](https://github.com/phase-rs/phase/blob/main/CONTRIBUTING.md) e [AI-CONTRIBUTOR](https://github.com/phase-rs/phase/blob/main/docs/AI-CONTRIBUTOR.md).

### Mapa de estudo e testes
Estes capítulos da Comprehensive Rules são índices de estudo (confirmar numeração na edição fixada). Não incluir uma cópia do livro de regras no nosso app.
| Domínio | Referência CR | Responsabilidade |
|---|---|---|
| Jogadores, início, vitória e derrota | 101–104 | Preparo, hierarquia carta/regra, determinação de resultados |
| Objetos, características, controlador, alvos, custos | 108–118 | Identidades e validação de escolhas; distinção entre dono e controlador |
| Zonas e tipos de carta | 3xx–4xx | Informação pública/privada, movimentos e novos objetos |
| Turno e combate | 5xx | Fases, passos, ataques, bloqueios, dano e prioridade |
| Conjurar, ativar, disparar, resolver | 601–608 | Custos, stack, escolhas, resolução e alvos ilegais |
| Efeitos, camadas, substituição e prevenção | 609–616 | Efeitos contínuos, timestamps, dependências, efeitos de reposição |
| Ações de estado e ações de palavra-chave | 701–704 | Consequências automáticas antes de conceder prioridade |
| Cópias, MDFC, transformação, face-down | 7xx | Representação correta de faces e identidade; confirmar subcapítulos atuais |
| Multiplayer e saída de jogadores | 8xx (especialmente 800 e 806) | Ordem de turnos, eliminar jogadores, objetos, efeitos |
| Commander | 903 | Comandante, construção, custo adicional, zona de comando, dano de combate |
| Atalhos e loops | seção correspondente da edição vigente | Atalhos propostos, repetições legais, empates e interrupções |

**Regra de engenharia:** nunca codificar uma exceção de carta dentro de um componente Angular. Na dúvida, registrar a carta e o cenário como issue com versão das regras, sequência mínima, comportamento esperado e fonte. Resolver no mecanismo compartilhado sempre que possível.

### Regras de Commander a preservar
- Free-for-all para quatro pessoas como padrão. Vida inicial 40, mão inicial de 7, deck total 100 incluindo comandante(s). Tratar Commander duplo autorizado (Partner e variantes compatíveis, Background, Doctor's companion e outras permissões conforme regras atuais), não presumir sempre 99+1.
- Singleton por identidade/nome Oracle conforme regras e exceções expressas, incluindo terrenos básicos e cartas que autorizam múltiplas cópias; identidade de cor considera as características aplicáveis e faces relevantes. Companions e suas regras ficam fora dos decks do MVP até verificação.
- Usar legalidade Commander e ban list versionadas. Restrições de Commander/companion e restrições de deck construção são distintas. Revalidar no início, não só ao salvar.
- Mulligan conforme procedimento London e ajustes de multiplayer: primeira tentativa gratuita em multiplayer, depois escolher cartas para colocar no fundo conforme número de mulligans aplicáveis; manter escolhas ocultas. Verificar procedimento e quem compra no primeiro turno para o perfil de regra adotado.
- Custo adicional de comandante por número de conjurações anteriores daquela carta da zona de comando: +2 genéricos por conjuração anterior. Não contar entradas por outros efeitos ou custo alternativo como se fossem conjurações da zona.
- Mudança de comandante para graveyard/exílio: decisão na ação baseada em estado aplicável (não substituir incorretamente a ida ao cemitério). Para mão/biblioteca, aplicar escolha de substituição conforme CR 903. A UI deve refletir a diferença e não mover a carta duas vezes.
- 21 de dano **de combate** acumulado de um mesmo comandante a um jogador causa derrota; rastrear identidade do comandante separadamente, inclusive se trocar de controlador. Não contabilizar dano de habilidade/não combate como commander damage. Não somar comandantes distintos.
- Vida, veneno, compra impossível, condições de vitória/derrota de cartas, empates e concessão são decididos pela engine. Não reduzir fim de jogo a vida <= 0.
- Brackets 1–5 e Game Changers são mecanismo de conversa de mesa; declarar bracket e mostrar diagnóstico baseado na lista oficial versionada. Não inventar algoritmo de power level ou tratar combos intencionais e todo comportamento de jogo como detectáveis automaticamente. Restrições de construção declaradas podem gerar alertas mesmo quando a lista é formalmente legal no formato.
- Regra Zero: escolher perfil e acordos antes de iniciar, com todos cientes; MVP usa regras oficiais e notas opcionais. Modificações de regra reais exigem suporte explícito, nunca um botão que altera arbitrariamente a engine.

---

## 3. Arquitetura definida (ADR-001 e ADR-002)

### 3.1 Diagrama

```text
            Cloudflare (conta Workers Paid existente)
   +------------------------+     +---------------------+
   | Static PWA (Angular)   |     | Worker / REST API   |
   | assets e manifests     |     | auth, convites      |
   +------------------------+     +----------+----------+
                                             |
                                  +----------v----------+
                                  | Room Durable Object |
                                  | WebSocket hibernável|
                                  | membros, lease, seq |
                                  +----+-----+-----+----+
                                       |     |     |
               +-----------------------+     |     +------------------+
               |                             |                        |
     +---------v----------+       +----------v---------+    +---------v--------+
     | Anfitrião           |       | Jogador B          |    | Jogadores C e D  |
     | Angular             |       | Angular renderer   |    | Angular renderer |
     | Web Worker + WASM   |       | projeção privada   |    | projeção privada |
     | Engine + state real |       | comandos de ação   |    | comandos de ação |
     | IndexedDB checkpoint|       +--------------------+    +------------------+
     +---------------------+
            |
            +---- D1: perfis/decks (após MVP local)
            +---- R2: artefatos versionados se necessário; backups opt-in futuros
                  via Worker autorizado, nunca endpoint público de snapshots
```

O anfitrião executa a engine no navegador, sendo a fonte autoritativa das regras. O Durable Object (DO) é autoridade sobre a sala, identidade, versão, sessão, ordenação e permissões de transporte; não calcula as regras do jogo. As pessoas convidadas recebem somente dados permitidos para a sua perspectiva. A UI envia intenções, não decide o resultado.

**Não confundir Web Worker do navegador com Cloudflare Worker:** o primeiro executa WASM e isola CPU da UI; o segundo atua no backend, sem carregar o banco de regras integral.

### 3.2 Stack e justificativa
| Camada | Escolha para V1 |
|---|---|
| Frontend | Angular standalone, TypeScript strict, Signals para estados derivados, RxJS para eventos/rede, SCSS/CSS Grid/Flex |
| Mesa | HTML/CSS 2D, componentes próprios; sem canvas/Three.js/PixiJS obrigatório. Só adicionar renderer especializado se profiling comprovar benefício |
| Motor | Formander Engine em Rust derivada do Phase (ainda usando o upstream fixado), compilada para WebAssembly com wasm-bindgen, execução em Web Worker dedicado |
| Rede | WSS via DO SQLite, API Hibernation, um objeto por roomId; sem polling contínuo |
| REST | Worker TypeScript, API versionada /api/v1, autenticação e autorização no servidor |
| Persistência | IndexedDB no host para jogo; DO storage para sala e metadados; D1 para perfis e decks persistentes; R2 opcional para arquivos grandes versionados |
| Build | Node compatível com Angular e toolchain da engine (CI de engine: 24.22.1), pnpm 11.25.0 com lockfile, Rust nightly-2026-11-19 e wasm-bindgen-cli 0.2.121 fixados, Wrangler para Cloudflare; revalidar ao atualizar |
| Deploy | PWA em Workers Static Assets ou Pages (escolher no resultado da PoC); Worker/DO pela configuração IaC do repositório |
| Testes | Rust upstream + cenários adicionais; Vitest ou runner Angular; Playwright para quatro contextos, mobile e falhas de rede |

Usar Docker apenas como ferramenta de build local/CI, opcional. **Não haverá um container executando a engine em produção no MVP**, salvo alteração explícita da arquitetura. O plano Workers Paid de US$ 5/mês está confirmado como assinatura existente, não como teto garantido de gasto: quotas são compartilhadas com outros projetos e DO/D1/R2 excedentes são cobrados conforme uso. Medir antes de aumentar recursos.

### 3.3 Alternativas e decisão
- **DO/WebSocket como relay + host WASM (preferido):** não requer sinalização WebRTC/TURN complexa para a primeira versão, permite reconectar e ter sala persistente. Ainda há custo de mensagens e escrita. Não é P2P direto; o jogo é hospedado pelo cliente com relay central.
- **WebRTC direta:** Phase já tem adaptadores para isso. Pode economizar relay de gameplay, mas NAT, TURN, reconexão, manutenção e proteção de estado precisam ser resolvidos. Avaliar depois se reaproveitar os adaptadores facilitar.
- **WASM dentro de Cloudflare Worker/DO:** alternativa autoritativa sem host, mas Workers têm limite de 128 MB por isolate incluindo JS e WASM; não presumir que catálogo, regras e IA caibam. Também exige adaptar bindings e persistência por acionamento. Só considerar após benchmark próprio.
- **Phase Server dedicado/Rust em Container:** fallback legítimo caso host móvel, vazamento de informação pelo host, estabilidade, cobertura ou custo/complexidade de relay justifiquem. A imagem oficial existe, mas adaptar disco efêmero e sessões. Preservar uma interface de transporte que permita migrar sem reescrever UI.
- **Reimplementar parser e motor em TypeScript:** rejeitado. Repetiria anos de trabalho e comprometeria fidelidade às regras.

### 3.4 Modelo de confiança
O host pode inspecionar a memória completa e trapacear, mesmo que sua interface esconda dados. Isso é aceito conscientemente para partidas privadas de amigos confiáveis, não aceitável para torneios. O relay não afirma validar a legalidade das jogadas. O backend impede acesso de estranhos, impersonação de assentos e envio de mensagens reservadas ao host, mas não prova que o host simulou corretamente. Se houver necessidade de competição ou confiança zero, migrar para engine executada em servidor confiável.

---

## 4. Formander Engine: derivação do Phase, limites e estratégia de upstream (ADR-002)

O Phase tem partes separadas. O README documenta `engine` (regras, parser, cartas), `phase-ai`, `engine-wasm`, `server-core`, `phase-server` e adaptadores frontend. No commit selecionado confirmar nomes/path e contratos reais; houve mudanças de parser/AST no histórico. A licença do repositório aparece como MIT e Apache-2.0; conferir cada crate, asset, dependências e notificações de distribuição. A licença do código não transfere direitos sobre cartas/ilustrações ou marcas de terceiros.

### Procedimento obrigatório
1. O Phase original permanece em `vendor/phase` como submodule com hash fixo até aprovação do gate de viabilidade. Após aprovação, preferir importação vendorizada com proveniência rastreável ou Git subtree em `packages/engine`, sob manutenção do Formander. Registrar revisão de origem, licenças, `Cargo.lock`, toolchain, wasm-bindgen e scripts; manter uma única árvore ativa. Não criar fork remoto sem autorização.
2. Ler README, CONTRIBUTING, guia de contribuição com IA, documentação de arquitetura e arquivos de instruções do repositório antes de tocar motor.
3. Compilação original e primeiros testes já passaram no GitHub Actions (Ubuntu 24.04). Continuar a suíte de regressão antes de importar o código próprio. O ambiente Windows registrado carece de Rust/Cargo/rustup/wasm-bindgen e WSL Ubuntu; usar o CI como alternativa ou preparar ambiente local autorizado.
4. Gerar módulos e base com scripts oficiais do commit (ex.: `scripts/gen-card-data.sh`, `scripts/build-wasm.sh`; confirmar existência). Evitar portar manualmente o Rust para TS.
5. Identificar API de inicialização, ação legal, estado, projeção por jogador, persistência, dados de catálogo, tokens, múltiplos jogadores e IA. Registrar as assinaturas **reais** em `docs/phase-integration.md`.
6. Projetar nosso **EnginePort** fino e testável. Reutilizar algoritmos e tipos existentes; não copiar o visual do cliente upstream. Caso adaptadores existentes contenham lógica aproveitável, preservar licenças e adaptar sem acoplamento React.
7. Não considerar uma carta suportada simplesmente porque está na lista de 34 mil+ registros. O Phase informa que há milhares ainda não implementadas. Verificar cobertura, ações e resultado em execução, inclusive multiplayer.
8. Atualizações upstream são seletivas e entram numa branch de integração, com diff de cobertura, testes e migração de dados. Versionar a engine própria independentemente e registrar o commit de origem; nunca atualizar enquanto uma partida está ativa.
9. Patches próprios pequenos e isolados; contribuir correções genéricas ao upstream conforme instruções do projeto quando autorizado. Não abrir PRs externos automaticamente.

### Contrato de integração (implementação atual e evolução prevista)
O `EnginePort` abaixo reflete as operações existentes em `packages/engine-adapter/src/index.ts` no commit auditado; os tipos ainda são provisórios. Não confundir com as assinaturas dos bindings Rust. A implementação `WorkerEngineClient` usa protocolo v1, comandos correlacionados por ID, fila no worker e timeout.

```ts
interface EnginePort {
  initialize(): Promise<EngineInfo>;
  loadCardDatabase(data: Uint8Array): Promise<number>;
  createGame(config: GameConfig): Promise<unknown>;
  submitAction(playerId: number, action: { type: string; [key: string]: unknown }): Promise<unknown>;
  getLegalActions(playerId: number): Promise<LegalActions>;
  getPlayerView(playerId: number): Promise<Record<string, unknown>>;
  serialize(): Promise<string>;
  restore(checkpoint: string): Promise<void>;
  dispose(): Promise<void>;
}
```

Na etapa 02.1, validar os bindings reais e refinar tipos e respostas de erro. O timeout do cliente não garante cancelamento de ação já enfileirada: uma ação expirada pode ter sido aplicada. Tratar resultado indeterminado com reconsulta/reconciliação e impedir retries cegos de mutações. Validar falhas de restauração, respostas rejeitadas, assentos, seeds, schemas e payloads antes de expor o contrato ao transporte. Serialização completa e comandos host-only nunca são APIs de convidados. Não tratar `Record<string, unknown>` como schema seguro.

- A interface vive em pacote compartilhado; implementação WASM roda no worker dedicado.
- Se o Phase já retornar estado mascarado, reutilizar e testar seu mecanismo, incluindo logs, escolhas, replays e snapshots. **Se não conseguir produzir projeções privadas corretas para todos os assentos, bloquear o release.**
- A engine governa IDs transitórios para instâncias, prioridades, custos, alvos e decisões; não sintetizar ações legais por heurística na UI.
- O host ou guest renderer não precisa carregar o catálogo integral de execução; só o host carrega artefatos necessários à engine. Medir se é viável carregar só as cartas requeridas sem romper o motor (tokens, cópias, transformações, efeitos que criam objetos e cards referenciados).
- Usar identificadores estáveis de ação e escolha, com versão do estado esperada. Não resolver redirecionamento de objetos copiando IDs de estado antigo.

---

## 5. Jornada completa, do primeiro acesso ao resultado

### 5.1 Home e perfil
Tela inicial enxuta: Jogar, Meus decks, Regras/ajuda e Configurações. Convidado entra com apelido; perfil persistente opcional em P1/P2. Usuário possui apodo/avatar original (sem copiar assets). Nenhum cadastro social obrigatório. IDs gerados pelo servidor, não por nome de exibição. Configurações persistem idioma, modo de movimento reduzido, tamanho da fonte e preferências de prioridade.

Autenticação: sessões assinadas ou tokens opacos de alta entropia de curta duração; HTTP-only Secure e SameSite se cookies, autorização em cada recurso, evitar segredo em URL/log. MVP pode usar convite + identidade de convidado, sem senhas inventadas e sem conta Google. Separar conta e token de assento para reconexão. Não armazenar senha em texto puro.

### 5.2 Criação de lobby
- Host toca Criar sala, recebe código/URL de convite revogável, 4 assentos e configuração de mesa.
- Nome opcional, bracket (1–5, sem avaliação automatizada de poder), notas Rule Zero, base/versão ativa, modo privado por padrão.
- Host seleciona deck, participantes entram via convite, escolhem deck válido, veem comandante(s), status de conexão, status de validação de carta, aceite das regras e botão Pronto.
- Impedir assento duplicado, sala lotada, nomes inadequados básico (texto escapado), versão incompatível e tentativa de se passar pelo host. Assento reservado durante reconexão. Host pode remover convidado **antes** da partida; expulsão durante partida deve ser política explícita e não editar o estado ilegalmente.
- Chat de texto opcional P2, apenas na sala; MVP usar Discord/voz externa. Evitar serviço de voz e microfone no primeiro build.
- Host não inicia até quatro lugares humanos prontos no modo de lançamento, salvo modos de teste e bots verificados posteriormente. Sala inválida mostra razão e não dá erro genérico.
- Mudança em deck/configuração desmarca Pronto de quem for afetado; configuração que altera regras exige novo aceite geral. Lobby expira se abandonado (proposta: 24h), invite expira/revogável.

### 5.3 Preparação
- Fixar `matchId`, versão da engine, catálogo, regras, decks manifest/ordenamento, identidade dos assentos, política de privacidade.
- Bloquear mudanças de deck após iniciar; confirmar todos à mesma versão. Guest não precisa baixar a engine, mas precisa entender schema dos dados.
- Sortear assentos/ordem e jogador inicial usando fonte aleatória apropriada do host/engine; persistir informações necessárias à recuperação. Não enviar seed de embaralhamento ou próxima carta aos convidados.
- Construir bibliotecas, separar comandantes, embaralhar e aplicar vida e mão inicial segundo regras; não montar baralhos a partir de estado incompleto.
- Engine solicita mulligan e escolhas de fundo. A UI local mostra a mão e decisões; oponentes veem somente contagem/status permitido. Bloquear início até conclusão.

### 5.4 Partida em curso
Na tela de combate, o estado autoritativo mostra:
- Seu campo, permanentes agrupados (terrenos, criaturas e outros) por categoria funcional; grupos podem ter stacks visuais apenas para tokens/terrenos equivalentes realmente distinguíveis.
- Sua mão privada, comandante(s)/command zone, vida, biblioteca, cemitério, exílio, mana pool por cor, marcadores relevantes, status de prioridade e fase.
- Três oponentes resumidos: vida, mana quando observável, quantidade de mão/biblioteca, comandantes, permanentes, status ativo/priority, presença e dano de comandante por origem. Abrir inspeção personalizada de cada board sem perder acesso à reação.
- Pilha explícita (topo, controlador, alvo/decisões visíveis), painel de eventos com filtros, e barra de ação contextual fixa.
- Ações possíveis: jogar terreno, conjurar, ativar, escolher alvo(s), selecionar modos, pagar custos, escolher X, atacar individualmente ou por grupo, distribuir dano, bloquear, ordenar triggers, revelar quando autorizado, passar prioridade, avançar somente quando legal e conceder.
- Nenhum gesto físico (tap, arrastar) efetiva jogada se a engine não a validar. Toque nas cartas oferece ações retornadas pelo motor, com motivo se bloqueadas. Ações irrevogáveis pedem confirmação quando apropriado; cancelar seleção antes de commit não é undo.
- Se ocorrer escolha pendente (modal, alvo, ordem, custo, busca), a UI mantém estado controlado até resposta autoritativa; não permitir sobreposição de duas escolhas incompatíveis.
- Nas ações automáticas (untap, draw, SBA), usar feedback visual leve, agrupar eventos mantendo ordem real. Não simular prioridade no frontend.
- Não usar timers para expulsar silenciosamente pessoa lenta. Exibir status de aguardando e oferecer pausa administrativa segura, não modificar jogo.

### 5.5 Turno, stack e prioridade
Representar a máquina de jogo vinda da engine. Lista indicativa: início/untap/upkeep/draw → principal pré-combate → combate (começo, atacantes, bloqueadores, dano, fim) → principal pós-combate → end/cleanup, com passos adicionais ou omitidos por efeitos. Contemplar primeiro/double strike, turnos e fases extras, ações durante cleanup se a regra exigir.

A UI distingue claramente jogador do turno, jogador com prioridade e jogador que tem decisão obrigatória. Uma ação de passar prioridade não significa passar o turno. Quando todos os jogadores aplicáveis passam em sequência, o motor resolve o topo da pilha ou progride conforme regras; após resolução, voltar à prioridade correta. Configurações de autopass são locais e conservadoras:
- Default: manual, botão Parar/Full Control.
- Opcional P1 após testes: passar em janelas explicitamente escolhidas se não houver decisão obrigatória e sem entrar em conflito com reações; invalidar autoações quando mudar a pilha/estado.
- Nunca consumir uma decisão de replacement effect, alvo, trigger opcional, pagamento, mulligan ou escolha escondida porque o usuário ativou autopass.
- Passar até a próxima etapa precisa respeitar interrupções de outros jogadores; não fazer loop infinito ou spam de rede para automatizar passes.
- Conjurar uma mágica inclui modos, custo alternativo/adicional, alvos e pagamento conforme ordem do engine; mostrar resumo antes da ação final quando necessário. Não escolher automaticamente mana com consequências (gatilhos, restrições, cores) quando a escolha importa.

### 5.6 Combate
- Seleção de atacantes com destinos legais individuais (jogadores ou outros objetos atacáveis conforme CR e engine). Permitir dividir ataques entre oponentes e respeitar restrições/obrigatoriedades.
- Cada defensor vê seus atacantes e seleciona bloqueadores; verificar evasão, menace, proteção, obrigatoriedades, múltiplos bloqueios e custos relevantes.
- Ordem/atribuição de dano segue versão atual das Comprehensive Rules, incluindo trample, deathtouch, first/double strike, prevenção e dano a comandante. Não reutilizar lógica antiga de ordem de bloqueadores se regras tiverem mudado.
- Visualizar previsão somente quando o cálculo puder ser garantido; identificar estimativas como não vinculantes. Confirmar ações contra o estado atual.
- Exibir quem causou dano e a quem. Dano simultâneo não é sequência artificial de animações que altera resultados.

### 5.7 Busca, informação oculta, escolhas e zonas
- Search de biblioteca: mostrar só as cartas autorizadas à pessoa responsável; permitir falha na busca somente quando legal; aplicar regras de ordem, embaralhamento e revelação. Cancelar com cuidado: não voltar quando informação nova foi revelada.
- Top/bottom, scry, surveil, look/reveal e escolhas secretas terão UI apropriada. Escolhas simultâneas não são reveladas antes da hora. Decisões opcionais têm Sim/Não explícitos.
- Cemitério em ordem quando relevante, exílio face-up ou face-down conforme permitido, command zone separada, stack navegável, tokens e cópias identificáveis.
- Instâncias de cartas não são identificadas apenas por nome ou edição; manter vínculo entre objetos e mudanças de zona conforme engine. IDs usados para cartas escondidas não podem criar rastreamento de objeto que as regras não permitam.

### 5.8 Pausa, desconexão, recuperação
- Guest cai: mostrar reconectando e conservar lugar. Reconnect com token de assento, backoff + jitter, obter snapshot da perspectiva e sincronizar sequência.
- Host cai: congelar ações novas de jogo, mostrar aviso e esperar recuperação. Não deixar um convidado recalcular por conta própria. Proposta V1: host retorna no mesmo dispositivo/perfil de navegador e recupera checkpoint local, com lease nova; se não voltar, cancelar ou encerrar como partida interrompida (sem vencedor inventado).
- Aplicativo do celular ir ao fundo pode suspender worker e rede. Preferir PC como anfitrião nas primeiras partidas; validar mobile como host antes de declarar suporte. O wake lock, se disponível e aceito, não garante sobrevivência em suspensão.
- Não substituir automaticamente por bot sem consentimento/regra de mesa e suporte à transferência de controlador; deixar política de desconexão configurada. Após tempo de tolerância, escolha explícita de continuar quando permitido ou interromper.
- Concessão é ação real do jogador, tratada pelo engine inclusive fora de prioridade quando legal. Jogador que deixa a partida pode ter objetos removidos, efeitos encerrados, decisões pendentes reatribuídas e ordem ajustada (multiplayer CR 800). Não apenas esconder seu painel.
- Reinício, refresh, socket duplicado, bloqueio do celular e troca Wi-Fi/4G fazem parte dos testes obrigatórios.

### 5.9 Final de partida
- Engine emite estado terminal: vencedor(es)/empate/derrota de cada jogador, motivo e condição encerrada. Se houver erro fatal ou abandono administrativo, registrar status INTERRUPTED/ABORTED, não como vitória.
- Travar novas jogadas e exibir tela de resultado, duração, número de turnos, classificação de eliminações se aplicável, comandantes, estatísticas públicas (dano, cartas conjuradas, triggers, opcional) e log público final resumido. Não afirmar estatística cuja origem não seja confiável.
- Não revelar mãos/bibliotecas escondidas de oponentes só porque jogo terminou; opção voluntária de compartilhar decklist/log.
- Salvar resumo uma única vez (idempotência por matchId). Rematch cria matchId novo e nova aleatoriedade; reaproveita lobby e escolhas de deck se os participantes desejarem. Revalidar nova versão de catálogo somente no próximo jogo.
- Botão Voltar ao lobby ou Sair. Retenção e limpeza de sessões expiradas sem apagar decks/perfis.

---

## 6. Interface — design original, mobile-first

O objetivo é transmitir sensação de mesa presencial com poucos passos e leitura clara. Proposta visual própria: superfícies escuras neutras, contraste alto, detalhes de cobre ou verde musgo opcionais, cards e tokens em painéis 2D. Não copiar template, proporções, posição exata de componentes, ícones, texturas, 3D, fontes proprietárias ou assets de outro cliente. Identidade definitiva e nome podem ser definidos após prototipação.

### Layouts responsivos
| Faixa proposta | Composição |
|---|---|
| 320–430 CSS px, vertical | Faixa de 3 oponentes compactos; board do jogador ou oponente inspecionado no centro; mão expansível e controles bottom fixos; stack/decisões em sheet |
| 431–767 / paisagem estreita | Campo principal maior, mão recolhível; oponente ativo em faixa lateral/abas conforme espaço |
| Tablet | Dois painéis, seu campo e inspeção oponente/stack; navegação por toque |
| Desktop | Mesa 2D com áreas simultâneas legíveis, mão, stack e histórico; atalhos de teclado |

Não usar breakpoint como único recurso: simular janelas pequenas, safe-area-inset, barras de navegador dinâmicas, teclado virtual, mudança de orientação. Testar no Poco X7 Pro, Android Chrome e pelo menos Safari iOS antes de declarar suporte iOS.

### Wireframe original (referência textual)
```text
+----------------------------------+
|   B 40      C 40      D 40       |  toque = inspecionar
| Fase / prioridade        Menu   |
|----------------------------------|
|   Campo inspecionado / meu board |
| [criaturas] [artefatos] [outros]  |
| [terrenos]                       |
|                                  |
|      Pilha (2) | Log | Zonas     |
|----------------------------------|
| Minha vida • mana • comandante   |
| [ mão recolhível / expandida ]   |
|      Ação contextual   Passar   |
+----------------------------------+
```

O board deve manter a região de ação acessível mesmo quando estamos inspecionando outro jogador. Uma decisão pendente abre sheet não modal sobre todo o canal de jogo, com foco e confirmação; se necessário modal de escolha bloqueia apenas o que não é permitido. Não esconder carta alvo atrás de sheet; oferecer visão resumida e botão expandir. Tabuleiro, stack e alvos precisam operar com toque (sem dependência de hover), teclado e leitor de tela quando possível.

### Componentes e microinterações
| Componente | Comportamento |
|---|---|
| CardTile | Arte autorizada ou template textual neutro; nome, status, P/T, contadores, tap, alvo, dono/controlador se relevante |
| CardInspector | Face(s), Oracle, edição escolhida, habilidades e ações legais; zoom acessível |
| Battlefield | Linhas/grupos, scroll apenas interno quando necessário, permanentes equipados/aura vinculados ao alvo |
| OpponentSummary | Vida, hand count, commander/status, abrir board, indicação de prioridade/decisão |
| HandDrawer | Respeitar largura, swipe/scroll, expansão planejada, sem arrastar página inteira |
| StackPanel | Ordem, alvos permitidos, ações de resposta, highlight de resolução |
| ChoiceSheet | Seleção simples/múltipla, mínimo/máximo, ordenação, pagamento de mana, validação e confirmação |
| CombatPlanner | Ataques/bloqueios por destino; rótulos em vez de depender somente de cor |
| ZonePanel | Biblioteca (contagem), graveyard, exílio, command zone; respeitar visibilidade |
| MatchHeader | Fase, turno, prioridade, rede, pausa, ajuda e menu de concessão |
| ResultPanel | Estado terminal, rematch e retorno ao lobby |

- Toque único abre ações/seleção contextual; toque longo abre inspeção se não conflitar com gestos nativos. Drag-and-drop opcional com equivalente por toque.
- Alvo legal: destaque discreto e rótulo; ação inválida recebe motivo. Gestos devem ser canceláveis antes do commit.
- Animações curtas que não bloqueiam próxima ação legal; preferir transform/opacity e modo reduzido. Sem uso obrigatório de partículas, câmera 3D, shaders, som ou loops renderizados.
- Touch target recomendado >= 44 CSS px; tipografia legível, contraste WCAG AA quando aplicável; não depender de cores para tapped/target/priority.
- Tabelas, listas de deck e log virtualizados quando crescerem, com keys estáveis; evitar 400 cartas renderizadas de uma vez como imagens grandes.
- Idioma padrão PT-BR, nomes/Oracle em EN quando tradução não estiver disponível ou conflitar com oficial; manter termos usuais de Magic e ajuda contextual traduzida. Não traduzir automaticamente texto de regra para parser.
- Ações críticas: feedback imediato de pending, ACK, rejeição e re-sync; se rede demorar, mostrar indicador, não criar estado de jogo local otimista que contradiga engine.

---

## 7. Cartas, decks e evolução do motor

### 7.1 Três conceitos separados
| Entidade | Finalidade |
|---|---|
| CardDefinition | Identidade lógica da carta; Oracle, habilidades, características, faces, identidade de cor, legalidade |
| Printing | Edição, collector number, idioma, apresentação e imagem autorizada; não altera regra Oracle da mesma carta |
| CardInstance | Objeto em uma partida: proprietário, controlador, zona, estado, marcadores, dano, face atual, attachments e vínculo de comandante; regras da engine governam mudança de identidade |

Usar ID de carta do Phase para execução e mapear de modo explícito aos identificadores de MTGJSON e Scryfall; não assumir UUID de edição igual a Oracle ID ou a ID do motor. Para cartas multiface, conferir se o ID refere carta inteira, face ou impressão. Tokens/cópias têm identidade de instância e definição própria conforme motor.

### 7.2 Dados, fontes e licenciamento
- [MTGJSON downloads](https://mtgjson.com/downloads/all-files/): base de referência usada na geração de dados do Phase, incluindo dados de cartas e mapeamentos de impressão. Selecionar arquivos realmente exigidos pelo script oficial, não baixar AllPrintings inteira no navegador.
- [Scryfall API](https://scryfall.com/docs/api), [bulk data](https://scryfall.com/docs/api/bulk-data) e [orientações de acesso](https://scryfall.com/docs/faqs/i-m-having-trouble-accessing-the-scryfall-api-or-i-m-blocked-17): pesquisa, metadados e links suportados para ilustrações somente nos termos aplicáveis. Em lote usar bulk; evitar uma chamada por carta, respeitar limite indicado (<10 chamadas/s), tratar 429 e backoff. Usar HTTPS e cabeçalhos conforme documentação quando aplicável.
- Fonte oficial de regras/Oracle/rulings prevalece em caso de conflito. Registrar data do rulings snapshot, não executar texto traduzido/impresso antigo em vez de Oracle vigente.
- O projeto pode usar seus próprios placeholders e informações funcionais, conteúdo autorizado e proveniente das fontes licenciadas. Não baixar, redistribuir ou reconstruir assets proprietários de outro jogo ou de sites sem permissão. Revisar condições para textos/imagens de Magic, [política de conteúdo de fãs](https://company.wizards.com/en/legal/fancontentpolicy), licenças do código/dados, marcas e atribuições antes de embutir conteúdo e antes de qualquer publicação. Projeto privado não equivale a autorização irrestrita.
- Arte original e token simbólico neutro são fallback; nenhuma carta deve depender de uma imagem para funcionar.

### 7.3 Pipeline reprodutível de atualização

Implementação inicial: `pnpm catalog:check` consulta versões remotas; `pnpm catalog:sync` usa `oracle-gen`, `card-data-validate` e `coverage-report` do Phase fixado para produzir candidato e relatórios. `data/coverage/changes.json` compara texto Oracle, legalidade, impressões, sets e tokens. O workflow diário verifica a fonte antes de baixar o corpus. O candidato é artefato de CI; ativação para partidas ainda depende dos gates de engine e de uma etapa de publicação autorizada. A versão candidata não altera partidas existentes.
```text
MTGJSON/Oracle/rulings e legalidade versionados
                 |
      scripts oficiais Phase + patches necessários
                 |
            parser -> AST -> regras
                 |
   mapa de cobertura + cenários Rust + testes multilaterais
                 |
   engine WASM + catálogo normalizado + índice leve de busca
                 |
      release manifest (hashes e versão de regras)
                 |
        ativação apenas para novos matches
```

Artefatos (nomes propostos): `manifest.json`, `engine.wasm`, bindings, `catalog-index.json` ou shards, `engine-card-data` no formato upstream, `coverage.json`, `legality.json`, `ruleset.json`, `printing-map.json` e metadados de origem. O manifesto inclui versão de app, protocolo, versão da Formander Engine e commit de origem Phase, data/hash de dados, engine ABI, ruleset, algoritmo de hash e tamanho. Artefatos usam URL imutável/versionada; a versão ativa é um ponteiro atualizado atomicamente após testes. Cache da PWA nunca mistura WASM de uma versão com dados de outra.

Processo:
1. Executar pipeline local/CI manual inicialmente; depois, agendar verificação de fonte (não download repetido sem mudanças). Detectar sets novos, erratas Oracle, bans/unbans, mudanças de bracket/rulings.
2. Baixar somente das fontes permitidas, validar SHA-256 quando publicado, schema e idempotência. Guardar hashes, datas e versões, não segredos.
3. Gerar dados por scripts upstream; conservar o raw no cache de build ou storage autorizado, não no Git se tamanho/licença desaconselham.
4. Produzir relatório comparativo: novas definições, faces, tokens, alterações de texto/legalidade, cartas removidas, regressões de parser e status de testes; classificar por relevância para decks do grupo.
5. Rodar testes de regras e fixtures dos decks; compilar WASM, executar testes unitários/integração; atualizar catálogo e índice.
6. Publicar manifest candidato somente após testes, verificar checksums/carregamento, manter versão anterior por período de rollback. Novas salas escolhem versão ativa; partida em andamento permanece fixada; não tentar restaurar um checkpoint numa ABI incompatível.
7. Se falhar, manter versão ativa anterior, relatório de diagnóstico e tarefa de correção; não deixar dados parcialmente publicados.

### 7.4 Qualidade de carta: cadastro não é suporte
Criar estados internos, mapeados a evidências reais do Phase, **não inventar que estes são os valores existentes no upstream**:
| Status | Significado e tratamento |
|---|---|
| known | Metadados encontrados, execução não verificada; não iniciar modo estrito |
| parsed | Parser produziu estrutura; não garante efeitos corretos |
| verified | Cenários relevantes executados com resultado esperado no engine/commit atual; ainda pode haver bugs |
| partial | Uma ou mais cláusulas conhecidamente ausentes/incorretas; bloquear na mesa automática |
| unsupported | Mecânica não implementada/parse falhou; bloquear |
| unavailable | Sem mapeamento/dados na versão da partida; bloquear |

Separar status de suporte da legalidade e da impressão. Um deck pode ser legal e incompatível. Cobertura percentual deve dizer denominador (Oracle identities elegíveis daquela versão, modos/efeitos testados, não número de reprints); nunca promover `fully parsed` a `verified` sem evidência em runtime. A validação de deck exibe lista de cartas com problemas, motivo, prioridade e link para issue interna. Em P1 aceitar apenas perfis de cartas autorizados pela política de cobertura escolhida; PoC valida decks pequenos sintéticos e decks reais do grupo sem alegar ausência de erros.

### 7.5 Adicionar/ corrigir uma carta nova
Não se programa obrigatoriamente uma classe por carta. Base de dados traz as características; parser identifica construções e produz uma árvore de ações; a engine executa mecanismos genéricos. Ex.: uma habilidade de comprar N cartas pode usar uma operação Draw(N), outras compartilham a mesma regra. Nome do tipo real deve vir do código.

Para uma carta de uma expansão nova ou caso reportado:
1. Identificar Oracle ID e impressão, texto oficial, data, rulings e regras correspondentes. Verificar os dois lados, habilidades anexadas, tipos e tokens.
2. Reproduzir em um cenário mínimo determinístico, com estado e alvos/choices explícitos; registrar o comportamento esperado e o atual.
3. Diagnosticar: problema de entrada/mapeamento, parser (texto -> AST), executor (AST -> efeito), regra genérica, projeção de estado, legal actions ou UI (efeito correto mas mal exibido).
4. Se a mecânica já existe, corrigir dados/parse de forma reutilizável. Se não, implementar operador genérico e validação conforme CR. Evitar lógica hardcoded pelo nome da carta; exceção só com justificativa e teste quando realmente necessária.
5. Seguir CONTRIBUTING e processo `engine-implementer` do commit do Phase ao editar a engine; consultar o guia de contribuição assistida por LLM. Fazer alterações pequenas e revisão técnica.
6. Testar parse positivo, negativas (texto parecido mas significado diferente), execução, custo/alvo inválido, resolução com mudança de alvo, interações com efeitos contínuos, multiplayer, informações privadas e serialização quando pertinentes. Testar pelo menos um outro exemplo que usa a mesma regra genérica.
7. Atualizar manifesto de cobertura e fixtures. Compilar WASM; rodar teste do deck/match e regressão; promover apenas quando verificável.
8. Publicar em versão nova da engine/dados. Se houver regressão, rollback do manifest para novas partidas.

### Issue template para cartas
```yaml
oracle_id: "<id>"
engine_card_id: "<id ou desconhecido>"
card_name: "<nome>"
ruleset_version: "<data/hash>"
phase_commit: "<sha>"
catalog_version: "<versão>"
context: "1v1 | multiplayer | commander"
expected: "<comportamento e referência CR/ruling>"
actual: "<comportamento reproduzido>"
minimal_setup: "<objetos, jogadores, zonas, recursos e ações>"
diagnosis: "data | parser | engine | projection | ui | unknown"
regression_tests: []
status: "reported"
```

Não anexar snapshots completos de uma partida real sem consentimento: podem conter mãos e bibliotecas privadas. Para bugs, gerar cenário sintético mínimo e log filtrado.

### 7.6 Decks e deck builder
Fluxo P1: colar lista texto e identificar comandante(s), preview, resolver ambiguidades, validação, salvar local ou conta e escolher no lobby. Suportar quantidade + nome e, se a gramática de importação validada permitir, set/collector number. Aceitar linhas vazias, cabeçalhos conhecidos e comentário conforme parser documentado. Preservar lista original e erros por linha; não ignorar cartas desconhecidas nem escolher aproximação sem aprovação.

- Moxfield/Archidekt: começar aceitando exportação de texto fornecida pelo usuário. Importar link direto posteriormente só via interfaces autorizadas e termos compatíveis.
- Busca fuzzy apenas auxilia: normalização de Unicode, acentos e capitalização, distinção de nomes com apóstrofo/faces. Resolver escolha ambígua com seleção visual. Não modificar nome de carta sem confirmação.
- Modelar comandantes e mainboard separados, impressão opcional; sideboard/maybeboard não entram (companion apenas quando suportado e legal).
- Validação sintática, quantidade, identidade de cor, duplicatas/exceções, elegibilidade dos comandantes (par permitido), legalidade, status da engine e configuração Rule Zero.
- Deck com problema retorna lista de erros bloqueantes e avisos não bloqueantes. Mostrar cobertura de cartas por status. Sem correção automática de lista.
- DeckRevision imutável ao iniciar partida; compartilhamento de lista só por ação/autorização (ninguém vê lista do oponente por defeito; comandante e bracket são públicos do lobby). Exportação simples de texto.
- Editor P2: busca e filtros (cor/identidade, custo, tipo, status, coleção opcional), quantidade permitida, curva de mana e estatísticas; usar catálogo leve no cliente, carregar impressão sob demanda. Não depender de preços/arte para editar.

---

## 8. Dados e estados do domínio

### 8.1 Estrutura proposta
| Entidade | Armazenamento | Campos mínimos |
|---|---|---|
| Profile | D1 ou local | userId, nickname, opções, createdAt, updatedAt |
| Deck | D1 + IndexedDB cache | deckId, ownerId, name, currentRevisionId, visibility |
| DeckRevision | D1 | revisionId, commanderIds, lista {defId, count, printingId?}, sourceFormat, createdAt |
| RulesetManifest | estático/R2 | id, crDate/hash, legalitiesRevision, bracketRevision, dataVersion |
| CatalogRelease | estático/R2 | id, engineCommit, assetHashes, engineABI, coverageRevision |
| Room | DO SQLite | roomId, metadata, ownerId, status, configRevision, inviteHash, expiresAt |
| Seat | DO SQLite | seatId, roomId, userId/guestId, role, ready, connectivity, sessionTokenHash, leaseVersion, deckRevisionRef |
| MatchMeta | DO SQLite | matchId, roomId, rulesetId, engineVersion, catalogVersion, hostSeatId, epoch, lastCommittedSeq, phaseStatus |
| EngineCheckpoint | IndexedDB host | matchId, epoch, stateSeq, engineABI, catalogVersion, bytes, checksum, createdAt |
| MatchSummary | D1 | matchId (unique), resultStatus, endedAt, public stats e IDs permitidos |
| BugReport | local/issue tracker | minimal reproduction, ruleset, engine version, status; sem dados privados por padrão |

No MVP, perfil convidado e decks locais já são suficientes; adicionar D1 quando fluxo online básico estiver funcional. Não criar D1, R2, serviço de filas ou cron sem necessidade comprovada. Não persistir mãos/bibliotecas completas em tabelas compartilhadas. DO guarda somente metadados e informações de controle; pode guardar replay/frames públicos limitados se indispensável e sanitizado. Nunca persistir snapshot completo em uma chave lida por guests.

### 8.2 Máquinas de estado
```text
Room: CREATED -> OPEN -> READY -> STARTING -> IN_MATCH
                      <- READY (mudança de configuração/deck)
                    STARTING -> OPEN (falha na inicialização)
                    IN_MATCH -> POST_MATCH -> OPEN (rematch)
                    qualquer estado apropriado -> CLOSED/EXPIRED

Match: INITIALIZING -> MULLIGAN -> RUNNING -> FINISHED
                 |                     |
                 +-----> ABORTED       +-> PAUSED -> RUNNING
                                       +-> RECOVERING -> RUNNING
                                       +-> INTERRUPTED
```

Ações, prioridade e decisões dentro de RUNNING vêm do estado do motor, não desta máquina administrativa. Um assento desconectado permanece membro até política de recuperação/concessão. Estado terminal é imutável. STARTING reclama lease e fixa manifesto; se algum cliente falhar, não permitir match fantasma ou dupla inicialização. Mudanças administrativas seguem revisão monotônica.

### 8.3 Versionamento
- `protocolVersion` para mensagens, `engineVersion` com hash, `catalogVersion`, `rulesetId`, `schemaVersion` de checkpoints, `appBuild`.
- Negociar compatibilidade no HELLO/START. Se frontend não puder ler schema da partida, bloquear e oferecer recarregar versão correta.
- Nunca converter checkpoint binário de forma ad hoc. Só restaurar usando mesma ABI e catálogo; migração explícita futura com testes de round trip.
- IDs opacos gerados com entropia forte (não enumeráveis); códigos humanos curtos são convites limitados por tentativa, não credencial de host. Expiração, rotação e revogação.

---

## 9. Protocolo de rede: contrato V1 (ADR-003)

### 9.1 Responsabilidades
Worker recebe HTTP, autentica, valida Origin e token de convite/assento, encaminha para DO pelo roomId. DO aceita WebSockets com API Hibernation, usa attachments com IDs e nível de autorização (sem segredos em logs), restaura metadados persistidos e garante que há um host com lease ativa. A engine recebe ações somente pelo host worker. O guest não envia snapshot e não escolhe destinatário de mensagens reservadas.

Endpoints propostos:
- `POST /api/v1/rooms` → cria sala, token e convite.
- `GET /api/v1/rooms/:id` → resumo permitido ao membro.
- `POST /api/v1/rooms/:id/join` → valida convite, reserva assento.
- `POST /api/v1/rooms/:id/resume` → reautentica assento e emite acesso curto.
- `GET /api/v1/rooms/:id/ws` → Upgrade validado; usar cookie seguro ou credencial curta de uso único sem logar query string.
- `GET /api/v1/catalog/manifest` → versão para novas partidas; assets imutáveis em static hosting.
- `GET/POST/PATCH /api/v1/decks` e leitura de revisões autorizadas (quando D1).
- `GET /api/v1/matches/:id/summary` → se usuário tem acesso.

Padronizar erros `ROOM_FULL`, `INVITE_EXPIRED`, `VERSION_MISMATCH`, `NOT_HOST`, `NOT_SEATED`, `STALE_STATE`, `INVALID_ACTION`, `DECISION_REQUIRED`, `ENGINE_UNSUPPORTED`, `HOST_OFFLINE`, `RATE_LIMITED`, `RESYNC_REQUIRED`. Mensagem traduzível, código estável, sem stack trace/segredos enviados.

### 9.2 Envelope conceitual
```ts
type WireEnvelope<T> = {
  protocolVersion: number;
  roomId: string;
  matchId?: string;
  epoch?: number;           // lease do host, monotônica
  messageId: string;        // deduplicação
  type: string;
  expectedStateSeq?: number;
  body: T;
};
```
Identidade de remetente deriva da sessão verificada pelo DO; não confiar em `playerId` livre informado no body. Schema runtime (ex.: Zod ou alternativa leve) em ambos os lados; limites de bytes, tipos, cardinalidade, rate limit, ações inválidas e backpressure. Validar JSON antes de materializar blobs; limitar compressão/descompressão e evitar snapshots gigantes. Metas de payload e quotas serão medidas com decks reais.

| Tipo | Origem → destino | Finalidade |
|---|---|---|
| HELLO / WELCOME | cliente ↔ DO | versão, sessão, resumo e sequence |
| ROOM_STATE / READY / CONFIG_UPDATE | membros ↔ DO | gestão administrativa, revisão |
| START_REQUEST / START_GRANTED | owner ↔ DO | lock de inicialização e lease |
| HOST_READY / START_COMMITTED | host ↔ DO | manifest confirmado e partida inicializada |
| ACTION_INTENT | seat → DO → host | actionId, legalActionId, escolhas, expectedSeq |
| ACTION_REJECTED | host → assento | motivo seguro; nenhuma alteração de seq |
| HOST_COMMIT | host → DO | seq nova e projeções por destinatário, metadados idempotentes |
| COMMIT_ACK | DO → host | commit registrado, sem reexecutar se repetido |
| PLAYER_VIEW | DO → assento específico | visão permitida, seq, versão; nunca broadcast de dados ocultos |
| PUBLIC_EVENT | DO → membros | evento revisado e filtrado para todos |
| RESYNC_REQUEST / VIEW_SNAPSHOT | seat ↔ host via DO | snapshot autorizado da perspectiva |
| PRESENCE / HOST_PAUSED | DO → sala | desconexão e estado administrativo |
| MATCH_FINISHED | host → DO → membros | resultado terminal; persistir uma vez |
| ABORT / REMATCH | owner/membros conforme política | administrativo; não fabricar resultado de engine |
| PING / PONG | cliente ↔ DO | heartbeat de rede, sem lógica de jogo |

### 9.3 Ordem e idempotência
1. Cada intenção tem `messageId/actionId` único e seq esperada. DO valida identidade, match, epoch e autorizações; encaminha somente ao host ativo.
2. Host processa ações em fila serial. Para duplicata, retorna resultado anterior, não aplica novamente. Valida seat/ação com motor, não pelo cliente.
3. Se aprovada, produz sequência contígua e vistas; persistir checkpoint local e registro de commit pendente antes de enviar `HOST_COMMIT`. Não confirmar visualmente como definitivo enquanto commit não foi aceito. Se reversão local não for segura, congelar e reconciliar.
4. DO verifica lease/epoch ativa e número esperado, registra seq e commitId atomicamente (SQLite), rejeita salto, duplicata retorna ACK idempotente; envia projeções por socket autorizado. Nunca retransmitir state bruto.
5. Guests aplicam apenas seq mais nova contígua (ou snapshot autorizado explícito). Lacuna dispara RESYNC, mensagem velha ignora. Para MVP preferir snapshot projetado do estado após cada ação **se benchmark de payload aprovar**; caso contrário deltas versionados e snapshot periódico. Não criar patch genérico sem definir semântica de IDs e dados privados.
6. Na perda de ACK, host reenvia commit com mesmo ID/seq e consulta high-water mark. Não reexecuta ação. Se DO registrou seq e encerrou antes de entregar visões, guests recuperam via RESYNC. Comunicação não pode prometer exatamente uma entrega; a propriedade desejada é aplicação idempotente e estado convergente.
7. Se host e relay tiverem seq incompatíveis sem checkpoint correspondente, congelar e indicar recuperação não comprovada; não escolher arbitrariamente um estado nem duplicar ação. Prod exige teste desse caso.

### 9.4 Hibernação, desconexão e host lease
DO utiliza `acceptWebSocket` hibernável e attachments, evita timers em memória indefinidos e polling; usar auto response de ping/pong quando adequado e alarms esparsos/idempotentes para expiração real. Recarregar estado durável quando hibernar. Sessão em socket não é uma credencial eterna; validar revogação conforme política.

Lease ativa de host é uma combinação de seat + epoch + token autorizado/prazo; invalidar sessão antiga antes de retomar, impedir duas abas do mesmo host enviando commits. Reconnect gera epoch nova com autorização do DO e exige conciliação de seq/estado. Aplicar mesma checagem a mensagens de resultado/snapshot. Não usar somente relógio do cliente.

**Checkpoint local inicialmente:** host salva bytes autoritativos, RNG, objetos/ordem de zonas, triggers, continuations e decisões pendentes via serialização suportada da engine, checksum, seq e ABI. Confirmar se API exporta isso de fato; se não, não assumir que JSON da UI permite restore. Manter último confirmado e pendente para conciliação; limitar espaço e limpar após retenção; avisar se quota IndexedDB falhar. Exportação de save só para host autorizado. Migração de host e backup remoto criptografado são P3 (se implementados: chaves fora de logs, acesso explícito, perda de segredo tratada, nunca replicar estado completo a todos). Não prometer recuperação se host perder o dispositivo ou arquivo.

### 9.5 Dados ocultos e privacidade
- Convidado não recebe decklist, seed RNG, ordem/id das cartas de biblioteca, mãos de terceiros, choices privados, carta face-down nem detalhes de ações legais de outro assento.
- Toda visão inclui campos públicos e privados apenas do viewer; log, animações, mensagem de erro, histórico e resumo final devem respeitar o mesmo filtro. Ocultar no CSS não é proteção.
- Nunca enviar pacote com as quatro visões em um único broadcast; DO valida host e entrega cada vista ao assento específico. Para teste, capturar mensagens recebidas (em fixture sintética) e buscar sentinelas privadas de outros jogadores.
- Espectador inicialmente desativado. Se futuro, projeção pública explícita e consentimento da mesa.
- O anfitrião continua tendo acesso técnico ao estado secreto completo. Essa é limitação aceita; não anunciar segurança competitiva.
- TLS, cookies/credenciais seguras, CSP, escaping de apelido/nome de deck, origin checks, tokens curtos, quotas por usuário/room/IP, controle de tamanho de convite/frames e armazenamento. Nunca confiar em campo de identidade vindo do cliente. Nenhuma chave Cloudflare no frontend.
- Logs de produção: matchId/roomId opacos, códigos/tempo/tamanho/seq, sem token, convite, conteúdo privado, payload bruto ou estado secreto. Bugs exportados mediante opt-in, com sanitização.
- Licenças, atribuições, dados de usuário e retenção documentados; convidado pode sair; usuário pode exportar/excluir dados próprios. Definir retenção inicial de salas abandonadas (24h proposta), resumo opt-in/local, logs curtos (7 dias proposta); confirmar política antes de produção.

---

## 10. Bots, automação e intervenções humanas

Bots são desejáveis, mas não requisito de lançamento. Reutilizar módulo `phase-ai` se conseguir operar com quatro jogadores e Commander no WASM escolhido. Somente ações legais e projeção permitida ao assento; AI não deve ler mão/ordem de biblioteca de outro jogador para tomar decisão. Verificar traps/regras e consumo, especialmente combos e múltiplos alvos. Preferir bot heurístico local, sem API de LLM paga.

- Bot executa em worker/fila com orçamento de tempo, limites de busca, cancelamento entre decisões e fallback de ação legal. Motor autoritativo aplica toda ação. Se travar, mostrar erro e pausar; não inventar uma jogada.
- Bot não inicia se não houver deck válido/suportado. Seleção de dificuldade futura deve mostrar efeito real, sem rótulos vazios.
- Default humano ocupa os quatro lugares; bots podem preencher assentos (P2) e testes podem usar agentes determinísticos simples.
- Automação de combos não significa detectar todos os infinitos. Implementar atalhos apenas quando a sequência é demonstrável, com escolhas/opções de interrupção, contador máximo e concordância exigida pela regra. Loops compulsórios sem progresso podem resultar em empate conforme regras; loop opcional requer decisão, não travar o navegador.
- Undo simples só **antes de confirmar** escolhas locais. Undo de ação comprometida, informação nova revelada, compra, aleatoriedade, triggers e respostas são complexos; não implementar rewind de jogo comprometido em P1. P3 pode oferecer rollback auditável de checkpoint com unanimidade, restrições para informação oculta e regras específicas.
- Assistência manual futura só como modo explicitamente separado, consentido e marcado como não totalmente automatizado. Não usar ajustes manuais para esconder defeitos do modo automatizado. Bug em carta durante partida: pausar, exportar cenário sanitizado, retomar se corrigível sem versão nova, ou interromper de forma honesta.

---

## 11. Desempenho, custos e operação

### 11.1 Hardware e metas (a medir)
Ambiente principal de teste: PC do Bruno (Ryzen 5 5600GT, RTX 2060 SUPER, 16 GB RAM) e Poco X7 Pro (Android). O PC é candidato natural para host inicial. Testar também aparelho mais modesto emprestado ou emulado, e rede móvel real.

| Métrica | Meta inicial proposta |
|---|---|
| UI em aparelho alvo | 60 fps quando animando/scroll, sem travar entrada; reduzir efeitos se não alcançar |
| Ação comum da engine host | p95 <= 100 ms após receber comando, sem contar decisões humanas |
| Reflexo da ação remota | p95 <= 400 ms em conexão estável (revisar após medir) |
| Memória host mobile | Alvo inicial <= 300 MB de memória total atribuível ao app/worker; metodologia documentada, sujeito a limites de browser |
| Reconnect guest | voltar ao estado correto em até 10 s em rede restabelecida (exclui espera por host ausente) |
| Payload | medir p50/p95/max por ação/visão; adotar snapshot/delta conforme tamanho e latência, não inventar limites do upstream |
| Estabilidade | partida de 2 h com quatro clientes, sem divergência, OOM, perda de ações ou degradação contínua |
| Inicialização | medir download WASM/dados comprimidos, cold vs warm cache; oferecer progresso e erro claro |

Dois perfis: guest (renderiza e recebe projeções) e host (roda engine e catálogo). Medir separadamente. Performance de render não é igual a tempo de engine; usar DevTools, timeline de worker, custom performance marks e amostras de memória onde browser suporta; nenhuma meta declarada como atingida antes do teste.

### 11.2 Métricas de build verificadas em 30/12/2026
Fonte: [run 52747247923](https://github.com/brunoforcato2014-byte/Formander/actions/runs/52747247923) e [relatório de viabilidade](https://github.com/brunoforcato2014-byte/Formander/blob/feature/formander-engine/docs/engine/feasibility-report.md).

| Perfil / artefato | Bytes WASM | MiB WASM | Bytes JS | Memória WASM inicial | Tempo de build |
|---|---:|---:|---:|---:|---:|
| wasm-dev isolado | 247.153.694 | 235,70 | 95.869 | 416 páginas (26 MiB) | 18m41s |
| release isolado | 64.833.876 | 61,83 | 119.545 | 373 páginas (23,31 MiB) | 21m58s |

- Build conjunto anterior: 26m24s, engine aproximadamente 236 MiB e draft 56 MiB; falhou depois na instalação do Chromium pelo Playwright 1.58.2 em Ubuntu 26.04, não no build da engine.
- Release reduziu o WASM bruto em aproximadamente 73,8%. Artefatos ZIP publicados no run aprovado: dev 42.360.441 bytes (~40,40 MiB), release 19.366.420 bytes (~18,47 MiB). Retenção configurada de 7 dias. ZIP não equivale a transferência HTTP, memória do processo ou tempo de inicialização.
- Os tempos são de builds frios por perfil, sem setup de ferramentas; os jobs rodaram em paralelo. Cache está configurado, ainda sem medição de ganho quente. Build dev inclui informações de debug; release usa otimização por tamanho, LTO, uma unidade de codegen e stripping, conforme relatório do repositório.
- O release de 61,83 MiB ainda exige investigação para distribuição mobile: medir compressão HTTP, download frio/quente, tempo de compilação/instanciação e pico de memória. Verificar stack guard e equivalência funcional de qualquer otimização; não remover regras para diminuir o binário. A memória linear inicial não representa consumo total. Validar hospedagem e limites de artefatos antes de escolher Static Assets/Pages/R2, sem provisionamento não autorizado.

### 11.3 Otimizações
- Separar chunk do host/WASM, lazy load quando anfitrião for criar/iniciar. Guests não baixam motor integral sem motivo.
- Web Worker de engine sem DOM, comunicar mensagens estruturadas e Transferable quando suportado; deserialização e projeção fora da renderização quente.
- Catálogo de busca indexado e compacto; cache versionado (IndexedDB/Cache Storage). Carregar visualizações em tamanho adequado, lazy loading de imagens, LRU e fallback textual. Não cachear coleção inteira de arte sem permissão ou necessidade.
- Evitar JSON completo para cada consumidor se parsing/conversão dominar; medir primeiro. Não retransmitir estado duplicado nem atualizações de visual do host para backend.
- RxJS/Signals com selectors pequenos, render incremental, `track` por IDs seguros e estáveis. Não manter estado duplicado em componentes conflitantes.
- Não bloquear interação esperando resolução de animação. Cancelar tarefas de rede e workers ao sair, limitar timers e listas.
- Auto pass não gerar milhares de mensagens por turno; agrupar somente transições já validadas e que não suprimam decisões de outros assentos.

### 11.4 Custos Cloudflare
A conta Workers Paid já existente é a base. Não contratar Container para a primeira fase. DO hibernável permite conservar sockets sem cobrar a duração ociosa nas condições da plataforma. A tarifa de requests aplica uma razão 20:1 a mensagens WebSocket recebidas para cobrança de requests (ver documentação atual); outras métricas, armazenamento, alarms, D1/R2 e tráfego/requests elegíveis têm regras próprias.

Estimativa ilustrativa de volume (não de fatura): 20 sessões/mês × 400 ações comprometidas por sessão × (intenção + commit) = 16.000 mensagens inbound de gameplay ao DO, antes de ACK/reconnect, lobby, heartbeats, REST, erros, bots e outras operações. A cobrança de requests de WS para este recorte tende a ser 800 equivalentes antes de agregação/regras de cobrança. **Não extrapolar isso para custo total**: medir atividade, uso compartilhado da conta e storage. Não afirmar gratuidade absoluta. A franquia e tarifas podem mudar; consultar [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) e [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).

Operação:
- Um DO por sala; sem job permanentemente rodando. Use alarms só para expiração e trabalho necessário.
- Limite inicial de salas simultâneas configurável e acesso por convite; rate limits para abuso.
- Acompanhar métricas de requests, CPU/duration, armazenamento, erros, tráfego, custos e releases. Configurar alertas de uso disponíveis na conta; alertas não são garantia de hard cap.
- Ambiente local primeiro, depois preview/staging isolado antes de produção. Sem deploy real ou serviço adicional pago sem autorização.
- Configuração versionada (bindings DO migrations, D1 migrations, compatibility date, envs); segredos em secrets, exemplos sem chaves. Não reaproveitar namespace/banco de Exile Compass.
- Rollback de app/engine/catalog por versão imutável. Evitar atualizar partidas ativas; informar janela de manutenção. Se DO reiniciar, reconectar; não confiar em memória persistente.
- Runbook: sem conexão → verificar status Worker/DO, versão/origin/session; versão de dados falha → manifest e hash; OOM host → medir memória/compatibilidade; host offline → esperar/recover; corrupção/dessincronia → congelar, relatório sanitizado e rematch autorizado.

---

## 12. Testes — matriz de comportamento e critérios de qualidade

Testar regras com cenários sintéticos determinísticos e resultados esperados verificados na CR/ruling. Usar fixtures originais ou dados disponibilizados legalmente. Evitar afirmar suporte universal a partir de um teste por mecanismo. Executar regressões upstream e adicionar testes de integração necessários. Não usar as mesmas funções da engine para calcular a expectativa e para calcular o resultado do teste (oráculo circular); codificar a expectativa independentemente com base em regra.

| ID | Cenário | Critério |
|---|---|---|
| R01 | Deck com 100 cartas, comandante adicional permitido, duplicatas/exceções, faces e identidade de cor | validação concorda com CR/ruleset |
| R02 | Deck com cartas banidas, carta legal mas não suportada, bracket incompatível | erro de legalidade distinto de cobertura/aviso |
| R03 | Quatro jogadores começam e fazem mulligan várias vezes | mãos privadas, fundo correto, reset não duplica compra |
| R04 | Turnos e prioridades em mesa com 4 | active player e priority player corretos; passagem sequencial |
| R05 | Mágica instantânea em resposta e counterspell | LIFO; alvo e controle correto; sem pular janela |
| R06 | Mágica sem nenhum alvo legal durante resolução | resolução conforme regras; alvos parcialmente legais tratados corretamente |
| R07 | Escolha de X, modos, custos adicionais/alternativos e híbridos | custo legal completo, discriminação de escolhas; sem gasto duplicado |
| R08 | Habilidade de mana vs não-mana, mana restrita, trigger | resolução e prioridade sem janelas indevidas |
| R09 | Vários triggers simultâneos de jogadores diferentes | ordem APNAP e escolha de ordem permitida por controlador |
| R10 | Efeitos contínuos em layers (tipo, habilidade, P/T), timestamps e dependências | características projetadas corretamente |
| R11 | Substituições concorrentes, prevenção, proteção, ward | decisão correta da pessoa aplicável, sem efeitos duplicados |
| R12 | SBA: vida, zero resistência, dano letal, regra de lendas, contadores opostos | lotes corretos até estabilizar; triggers e prioridades depois |
| R13 | Atacar oponentes distintos e outros destinos legais | seleção por atacante/destino, resposta de cada defensor |
| R14 | First/double strike, múltiplos bloqueios, trample/deathtouch | passos e dano corretos na versão de regras fixada |
| R15 | Comandante conjurado da zona múltiplas vezes, saída e volta | tax por comandante, escolhas de zona corretas |
| R16 | Dano de comandante com controle roubado e dois comandantes diferentes | rastrear identidade; apenas dano de combate; derrota quando aplicável |
| R17 | Blink, reanimação, tokens, cópias de spell/permanente, MDFC/transform | objeto identificado e características/estado governados corretamente |
| R18 | Auras/equipamentos, efeitos de controle e anexos inválidos | mudança de zona/controlador, anexos e SBAs coerentes |
| R19 | Buscar/revelar, scry/surveil, embaralhar e escolhas ocultas | somente os viewers autorizados recebem informação |
| R20 | Jogador concede durante resolução e outros continuam | cumprir CR multiplayer, prioridades/decisões/objetos consistentes |
| R21 | Turnos extras, pular passos, cleanup com trigger | sequência real respeitada sem suprimir prioridade |
| R22 | Condição alternativa de vitória, perda por compra/veneno, empate | resultado terminal correto, não usar só HP |
| R23 | Loop compulsório ou opcional, ação automatizada repetitiva | resultado/decisão conforme regra; limite contra travamento |
| R24 | Save/restore em trigger pendente, decisão privada e busca | mesma próxima ação e projeções, sem repetir custos/decisões |
| R25 | Atualização Oracle/errata ou regra | tests diferenciam versões; match existente mantém dados fixos |
| R26 | Efeitos que referem "cada oponente", "outro jogador" e alvos múltiplos | escopo correto com 4 e após eliminações |
| R27 | Quantidades grandes de tokens, contadores, mágicas copiadas | cálculo correto, limites de desempenho sem alterar a regra |

Detalhar testes adicionais por mecânica de cartas dos decks reais do grupo. Se um caso necessário divergir e não houver solução upstream imediata, bloquear carta/perfil específico ou rever escolha de engine. Não falsificar aprovação.

### Protocolo / segurança
| ID | Teste | Resultado esperado |
|---|---|---|
| N01 | 4 contextos independentes, mensagens simultâneas | ordem única, cada ação aplicada uma vez |
| N02 | duplicar actionId/commitId e perder ACK | nenhum custo/dano repetido; estado convergente |
| N03 | desordenar frames, lacunas e snapshot antiga | detecta stale/gap, re-sync da vista correta |
| N04 | queda/retorno de guest e múltiplas abas | assento correto, token validado, não duplicar participante |
| N05 | host perde conexão antes/depois de persistir checkpoint ou após ACK perdido | conciliação correta ou interrupção explícita; sem split brain |
| N06 | refresh do host e takeover da própria sessão | epoch nova, mensagens de host antigo rejeitadas |
| N07 | DO hiberna/reinicia/desconecta sockets | metadados reidratados; reconnect funcional |
| N08 | guest tenta enviar HOST_COMMIT, mudar seat, receber private view de outro | erro autorizado, nenhum vazamento |
| N09 | frame excessivo, JSON inválido, spam e token expirado | rate limit/limites, erro seguro, sem indisponibilidade indevida |
| N10 | valores secretos sentinela em mãos/library/face-down e logs | não aparecem nas mensagens, cache ou UI do adversário |
| N11 | deploy de schema/catalog novo no meio de jogo | match pinado, incompatibilidade tratada |
| N12 | sala lotada, convite revogado, rejoin, expirado, ready invalidado | fluxo correto e estados consistentes |
| N13 | perda de internet em fase de decisão obrigatória | pausa e restauração sem autopass involuntário |
| N14 | falha de persistência/quota de IndexedDB | pausar ou avisar limitação; não confirmar save inexistente |
| N15 | terminar e rematch simultâneo | um resultado por matchId, IDs/aleatoriedade novos |

### UI / usabilidade
- Playwright com quatro contextos (sessões distintas) e viewport 320x568, 390x844, 430x932, tablet, desktop 1366x768 e orientação horizontal. Testar teclado aberto, zoom, fontes maiores, safe areas e rede lenta. Capturar screenshots para review de overflow; nenhum botão crítico fora da viewport, mão e confirmação sempre acessíveis.
- Teste manual no Poco X7 Pro, com turbo/redução de animação e interrupção por outra aplicação. Teste convidado e anfitrião.
- Usar inputs por toque, teclado e acessibilidade; nome/estado/ícone visíveis sem depender de cor. Stack e alvo não ficam encobertos pela mão.
- Verificar carregar sem arte, imagem ausente, slow cache, offline inicial, reload de PWA; nenhuma nova jogada para guest offline.
- Testar cartas agrupadas, mesa com dezenas de permanentes, longos textos, muitos triggers, vários comandantes e zonas populosas.
- Teste ponta a ponta real com amigos por uma sessão completa; coletar tempo para ações, atritos e feedback. Não pedir que joguem com dados sensíveis para registrar debug.

### Critério de pronto para MVP
- [ ] Quatro pessoas conseguem criar sala e iniciar um deck validado sem depender de Docker/Container em produção.
- [ ] A engine WASM funciona fora do cliente React, num worker, com resultados verificáveis de ações multiplayer fundamentais.
- [ ] A versão do código/dados é imutável por partida; usuários não misturam versões.
- [ ] Nenhuma informação privada de outro jogador é recebida pelo guest em testes de captura.
- [ ] Reconexão de guest e retorno do host no mesmo dispositivo funcionam com cenários de ACK perdido; falhas irrecuperáveis são explícitas.
- [ ] Vida, comandante, prioridade, stack, combate, triggers, escolhas, concessão e resultado seguem os cenários validados; nenhuma carta já identificada como quebrada é aceita no modo automático.
- [ ] Interface legível em celular na vertical e desktop; sem overflow bloqueante ou necessidade de desktop para convidado.
- [ ] Histórico público/resumo terminal não vaza informação e rematch não reusa estado antigo.
- [ ] CI verde, licenças e fontes documentadas, deploy reproducível em staging, métricas coletadas e relatório de custo/performance reais.
- [ ] Partida de duas horas com quatro pessoas concluída ou validamente encerrada; problemas registrados com prioridade e decisão explícita do dono do projeto.

---

## 13. Organização do repositório e implementação por fases

Estrutura proposta (ajustar ao monorepo existente se houver, sem introduzir Nx por obrigação):
```text
/
  SPEC.md
  README.md
  AGENTS.md
  docs/
    adr/                    # ADR-001 fundação; ADR-002 engine própria
    engine/                 # architecture, dependency-map, upstream-inventory, feasibility-report
    phase-integration.md    # APIs reais do commit escolhido
    rules-coverage.md       # evidência de cenários e limitações
    protocol.md
    costs-and-metrics.md
    release-runbook.md
  apps/
    web/                    # Angular standalone, PWA
    edge/                   # Worker, REST, Room DO
  packages/
    domain/                 # schemas, tipos de config/identity/view
    engine/                 # futura árvore Rust própria; NÃO criada até aprovação
    engine-adapter/         # EnginePort + WorkerEngineClient; worker em apps/web
    transport/              # interface relay + local test adapter
    card-catalog/           # import/index/resolve/coverage
    test-fixtures/          # dados sintéticos e testes de integração
  vendor/
    phase/                  # submodule fixado; temporário até gate e importação própria
  scripts/
    setup/                  # verificação de ambiente
    phase-build/            # build isolado wasm-dev/release e manifesto
    engine-build/           # testes Rust contra o upstream fixado
    catalog-sync/
    coverage/
  tests/
    engine/                 # probes Rust e futuros cenários críticos
    e2e/
    rules/
    load/
  .github/workflows/        # builds, testes, validação de manifesto
  LICENSES/                 # upstream, deps, atribuições
```

No frontend, separar features (`home`, `decks`, `lobby`, `match`, `results`) de shared UI e state, motor, transporte. Angular stores/services devem ser independentes dos templates. No backend, separar auth, routing, room-domain, persistence e protocol. Não criar um service com tudo ou espalhar regra de jogo nos componentes.

### Numeração das entregas
Os prompts de trabalho usam a numeração abaixo; ela detalha as fases originais da v0.1 sem mudar o escopo de produto. A antiga Etapa 0 (prova técnica) corresponde aos prompts 01, 02 e 02.1; a antiga Etapa 1 (relay/lobby) começa no prompt 03. Não confundir números de prompt com prioridades P0–P3.

| Prompt | Entrega | Estado em 30/12/2026 |
|---|---|---|
| 01 | Fundação, monorepo, GitHub e infraestrutura local | Estrutura aprovada |
| 02 | Investigação do Phase, adaptador e CI de engine; correção emergencial de pipeline | Build e smoke test aprovados; regras parcialmente testadas |
| **02.1** | **Consolidação da Formander Engine** | **Próximo; NO-GO para multiplayer** |
| 03 | Relay, lobby, multiplayer e reconexão | Bloqueado pelo gate 02.1 |
| 04 | Catálogo e decks | Planejado |
| 05 | Mesa Commander e cliente jogável | Planejado |
| 06 | Identidade visual e usabilidade mobile | Planejado |
| 07 | Estabilidade, beta e deploy autorizado | Planejado |
| Futuro | Bots, perfil avançado, replay e expansões | Fora do MVP |

### Prompt 01/02 — evidências já obtidas
- [x] Pin do commit Phase e inventário inicial de APIs; licenciamento detalhado ainda requer revisão.
- [x] Fundação Angular/Cloudflare e diagnóstico local; sem lobby real.
- [x] Compilação Rust e testes selecionados em Linux CI; builds WASM dev e release isolados.
- [x] Web Worker e adaptador TypeScript; teste Chromium de inicialização/ping dev.
- [x] Quatro assentos e 40 vida em fixture Rust, privacidade de uma mão e checkpoint básico.
- [x] CI com Ubuntu 24.04, cache, artefatos e jobs separados; resultados de run 52747247923.
- [ ] Partida real de quatro jogadores via Web Worker, matriz crítica completa, cobertura de decks e medições runtime/mobile.
- [ ] Engine própria importada em `packages/engine`; bloqueada pelo gate de viabilidade.

### Prompt 02.1 — consolidação e validação de Commander (próxima tarefa)
Trabalhar sobre `feature/formander-engine`, preservando o histórico. Ler `SPEC.md`, `AGENTS.md`, ADR-002, documentação da engine, scripts, testes e CI. Conferir o HEAD atual e os resultados mais recentes. Se o SPEC do GitHub ainda estiver desatualizado, sincronizar esta revisão preservando decisões e eventuais mudanças posteriores comprovadas. Não recriar o ambiente, alterar o upstream ou iniciar o lobby sem necessidade.

**A. Harness real e testes de regras**
- Usar as APIs efetivamente exportadas do commit fixado, carregar uma base de cartas autorizada/reproduzível e criar partida de quatro assentos com decks de teste válidos. Fixtures sintéticas são úteis em Rust, mas não substituem a inicialização real pelo binding WASM. Registrar seed, ruleset e origem dos dados.
- Completar os cenários R03, R04, R05, R13, R15, R16, R19, R20, R24 e R26 da seção 12, com expectativas independentes baseadas nas CR fixadas. Priorizar testes upstream reaproveitáveis e adicionar regressões próprias. Incluir mulligan, prioridade sequencial, instantânea/counterspell, combate contra defensores distintos, commander tax e escolhas de zona, dano de comandante mesmo com troca de controle, concessão durante resolução, efeitos multioponente, terminal e continuidade após eliminação.
- Criar E2E real que execute o fluxo `loadCardDatabase → createGame → getLegalActions/getPlayerView → submitAction → serialize/restore → continuar`, através do EnginePort e Web Worker, com quatro assentos. Pode ser harness de diagnóstico sem UI final; não fabricar ações, sucesso ou snapshots.

**B. Privacidade, checkpoints e contrato**
- Inspecionar os quatro payloads serializados do binding real, inclusive mãos, biblioteca/ordem, IDs de objetos ocultos, escolhas privadas, legal actions, logs e erros. Usar marcadores conhecidos e verificar tanto ausência nos não autorizados quanto presença quando autorizados. Não exportar estado completo para convidados.
- Round-trip com escolha privada, trigger ou busca pendente: destruir instância, restaurar, comparar estado autoritativo, próxima ação, projeções e continuar sem duplicar custos/efeitos. Verificar incompatibilidade de versão e erro de restore.
- Refinar schemas TypeScript e validação de fronteira; testar timeout de comando mutante, falhas de worker, duplicação e resposta fora de ordem. Não repetir automaticamente ação de resultado incerto. Manter a engine no worker do host e a UI livre de regras duplicadas.

**C. Build, produção e desempenho**
- Preservar CI e caches já funcionais. Testar o artefato `release` no Chromium, além de dev, com manifesto verificado e teste real de ações. Evitar reexecutar builds caros sem necessidade; separar build de testes e reutilizar artefatos válidos por revisão/perfil. Não declarar o CI geral aprovado sem execução; verificar também lint/typecheck/test e E2E de diagnóstico.
- Medir WASM/JS e dados, transferência HTTP real (com compressão), cold/warm start, tempo de ações, memória do host e diferença host/guest. Registrar hardware, ambiente e método. Investigar 61,83 MiB do release e reduzir somente com regressões comprovadas; não remover dependências essenciais. Testar PC e Poco X7 Pro quando disponíveis; indisponibilidade de Android deve ser registrada, não simulada como medição real.
- Confirmar cobertura de decks do grupo quando houver listas; não afirmar compatibilidade de todas as cartas. Se listas não forem fornecidas, documentar a lacuna e usar decks de teste explicitamente identificados.

**D. Gate e derivação própria**
- GO técnico para derivar somente com build Rust/WASM reproduzível, partida de quatro assentos e ações reais, cenários críticos aprovados, privacidade por assento e restore pendente comprovados. GO condicional apenas para lacunas delimitadas não bloqueantes, com plano e evidências; não liberar multiplayer se algum requisito crítico faltar. NO-GO se evidências críticas ausentes, vazamento ou problema estrutural.
- Após GO, importar a revisão aprovada para `packages/engine` com proveniência rastreável (vendorização ou Git subtree), licenças e avisos; manter versionamento próprio e integração fina TypeScript. Não criar fork remoto sem autorização. Manter uma única árvore ativa após os testes de regressão passarem; não remover o submodule antes de confirmar equivalência. Retirar React/draft/outros módulos apenas após análise das dependências e testes. Não fazer renomeação global cega.
- Executar novamente regressões e builds da versão derivada antes de liberar Prompt 03. Se não houver GO, manter submodule fixado e documentar próximo passo; não partir automaticamente para reescrita TypeScript ou servidor dedicado.

**Aceite da etapa:** evidências rastreáveis por cenário/commit/run, resultados explícitos (aprovado, falhou, parcial, não executado), contrato funcional em navegador, privacidade e recuperação verificadas, relatório de riscos/medições, decisão GO/NO-GO e regressões da versão própria caso derivada. Métricas mobile e cobertura dos decks não disponíveis permanecem gates para beta/uso real, com escopo de eventual GO de laboratório explicitado. Não fazer merge automático em master nem deploy.

Atualizar `docs/engine/feasibility-report.md`, `docs/rules-coverage.md`, `docs/phase-integration.md`, ADR-002, SPEC.md, ROADMAP.md e CHANGELOG.md. Eliminar contradições de documentação (ex.: `rules-coverage.md` ainda dizia que nenhum teste havia sido executado em auditoria anterior). Entregar comandos de reprodução e lista de pendências verificáveis, sem inventar métricas.

### Prompt 03 — relay e lobby vertical slice (após gate)
- [ ] Worker/DO local, envelope tipado, auth simples + convite, quatro lugares, ready, host lease, seq, start.
- [ ] Testar quatro contextos e fluxo fim-a-fim com engine adapter real sem visual final.
- [ ] Implementar snapshots projetados/re-sync, persistência do host em IndexedDB, idempotência e políticas de falha. Validar ausência de vazamento no transporte, inclusive reconnect.

### Prompt 04 — cartas e decks
- [ ] Deck import texto e validação para iniciar P1; separar Oracle ID/printing e coverage. Arte e deck builder continuam simples.
- [ ] Versionar catálogo, suporte de cartas, ban list e rulesets. Priorizar decks do grupo; bloquear carta/choice incompatível, nunca aceitar efeito silenciosamente.

### Prompt 05/06 — cliente jogável e identidade visual mobile
- [ ] Wireframe próprio Angular responsivo, fixtures explicitamente sintéticas enquanto necessário; integrar views e legalActions reais.
- [ ] Mão, battlefield, oponentes, zonas, stack, prioridade, choice sheet, combate e resultado.
- [ ] Testar gestos, toque, legibilidade, scroll, acessibilidade e performance em mobile. Não duplicar regras no frontend.

### Prompt 07 — estabilidade e beta privada
- [ ] Testes de quedas, hibernação, conflitos, re-sync, ACK perdido, sessões de 2h e visibilidade de segredos; revisar doc de confiança.
- [ ] Versionamento de catálogo, cache, release e pipeline; revisar segurança, proteção de branches e licenças.
- [ ] Staging Cloudflare só com autorização, validar custos e limites. Decidir hospedagem dos artefatos após medir tamanho/transferência.
- [ ] Mesa real com amigos; corrigir atritos antes de disponibilizar uso privado normal.

### Expansões (após MVP)
- [ ] Bots locais com orçamento e projeção adequada.
- [ ] Perfil e D1 persistente se ainda não feito; deck editor e busca/autocomplete.
- [ ] Histórico, replay público sanitizado, stats e ajustes de atalhos.
- [ ] Integração opcional com nosso Magic-Collection por API/import, sem dependência obrigatória.
- [ ] Host migration, backups, modo server autoritativo e outros formatos só após evidência e novo ADR.

Não estimar prazo fixo antes do gate de viabilidade. Reaproveitar código Rust economiza trabalho, mas integração multiplayer, escolhas e cobertura de cartas exigem testes e engenharia.

### Regras de trabalho para agentes e PRs
- Primeiro ler SPEC.md, ADRs e instruções locais do repo; documentar divergências. Consumir tipos existentes e APIs reais, sem criar mocks que escondam falhas.
- Cada PR pequeno com testes, descrição de intenção, reproduções e efeito em versões. Mudança de regra exige referência CR/ruling e cenário.
- Escrever testes antes ou junto da correção; não desabilitar testes para passar; não editar fixtures esperadas sem justificativa.
- Sem acesso indevido a serviços de terceiros, scraping do Manafold, geração de UI indistinguível, reutilização de assets ou violação de licenças.
- Sem segredos, token de API, conta Cloudflare ou dados de partida em Git. Usar variáveis de ambiente/Secrets; proteger branches.
- Não iniciar deploy, billing, criação de conta/recurso ou contribuição externa sem pedido explícito.
- Atualizar SPEC/ADR quando decisões reais mudarem. Use TODO quando uma API não foi identificada. Não adicionar dependências só por conveniência.

---

## 14. Decisões pendentes e riscos

| Decisão/risco | Status | Como resolver |
|---|---|---|
| Formander Engine derivada e Commander WASM ponta a ponta | upstream fixado; quatro assentos em fixture Rust e ping no navegador aprovados, partida real pendente | harness + cenários multilaterais; gate antes da derivação |
| Projeções individuais e serialização com decisões pendentes | bloqueante | testar API real, restaurar e inspecionar frames |
| Cobertura de cartas usadas pelos amigos | desconhecida até importar decks | relatório por carta, fixtures e backlog |
| Host smartphone em background | risco alto | preferir PC host, testar suspensão, explicitar a limitação |
| Consumo WASM e tamanho de catálogo | release 61,83 MiB bruto; transferência, memória e catálogo não medidos | métricas host/guest, compressão, lazy load e profiling; verificar limites de hospedagem |
| Confiança de host e privacidade de backup | risco aceito para amigos, não competitivo | documento de confiança, evitar snapshots públicos |
| Latência/custo DO mesmo com sockets hibernáveis | estimativa, não medido | staging limitado e analytics |
| Atualização de dados e licença de imagens/textos | revisão obrigatória | fontes permitidas, avisos e fallback neutro |
| Versões de Angular, Rust, Node, Wrangler, ABI | lockfile presente; Rust/Node/wasm-bindgen pinados no CI de engine; ABI e schemas a amadurecer | validar compatibilidade, manifestos e atualização versionada |
| Visual final e paleta | nome Formander definido; design em aberto | wireframe próprio testável, revisão com Bruno |
| Processo de convite/contas persistentes | proposta P1 | guest privado primeiro, D1 depois se necessário |
| Hospedagem em Pages vs Worker Static Assets | a escolher | teste de deploy e headers/cache |
| Bot fill e IA com 4 jogadores | opcional, não validado | PoC separada após MVP humano |
| Expansão pública | fora de escopo | novo planejamento de direitos, segurança e custos |

**Não transformar hipóteses em promessas:** compilação, três probes Rust, um teste upstream selecionado e smoke test de WASM dev no Chromium foram aprovados no CI. Isso não comprova uma partida completa em nossa arquitetura, desempenho mobile, privacidade integral, recuperação durante decisões ou cobertura dos decks da turma. A proteção das branches e o CI geral devem ser revalidados. O NO-GO para multiplayer permanece até fechar os requisitos críticos.

---

## 15. Referências e leitura obrigatória

Consultadas/identificadas para a v0.1 em 29/12/2026; evidências do Formander atualizadas em 30/12/2026. Verificar versão e licença no início de cada implementação. Links abaixo são pontos de consulta; não incorporam código ou assets de ferramentas proprietárias.

### Evidências próprias do Formander (v0.2)
- Branch: https://github.com/brunoforcato2014-byte/Formander/tree/feature/formander-engine
- CI aprovado: https://github.com/brunoforcato2014-byte/Formander/actions/runs/52747247923
- Relatório: https://github.com/brunoforcato2014-byte/Formander/blob/feature/formander-engine/docs/engine/feasibility-report.md
- ADR-002: https://github.com/brunoforcato2014-byte/Formander/blob/feature/formander-engine/docs/adr/002-formander-engine.md
- Probes: https://github.com/brunoforcato2014-byte/Formander/blob/feature/formander-engine/tests/engine/commander_probe.rs
- Workflow: https://github.com/brunoforcato2014-byte/Formander/blob/feature/formander-engine/.github/workflows/phase.yml
- Smoke test: https://github.com/brunoforcato2014-byte/Formander/blob/feature/formander-engine/tests/e2e/engine-wasm.spec.ts

### Regras
- Wizards — regras completas: https://magic.wizards.com/en/rules
- Wizards — Commander: https://magic.wizards.com/en/formats/commander
- Wizards — Commander PT-BR: https://magic.wizards.com/pt-BR/formats/commander
- Wizards — banidos/restritos: https://magic.wizards.com/en/banned-restricted-list
- Wizards — atualização ban list: https://magic.wizards.com/en/news/announcements/commander-banned-and-restricted-december-14-2026
- Wizards — brackets e Game Changers: https://www.magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026
- Gatherer — https://gatherer.wizards.com/
- Wizards — política de conteúdo de fãs (revisar aplicabilidade): https://company.wizards.com/en/legal/fancontentpolicy

### Phase e dados
- Projeto e licença(s): https://github.com/phase-rs/phase
- README/arquitetura: https://github.com/phase-rs/phase/blob/main/README.md
- Contribuição: https://github.com/phase-rs/phase/blob/main/CONTRIBUTING.md
- Guia para implementar cartas: https://github.com/phase-rs/phase/blob/main/docs/AI-CONTRIBUTOR.md
- Releases: https://github.com/phase-rs/phase/releases
- Preview testada pelo Bruno: https://preview.phase-rs.dev/
- MTGJSON files e FAQ: https://mtgjson.com/downloads/all-files/ • https://mtgjson.com/faq/
- Scryfall API e bulk: https://scryfall.com/docs/api • https://scryfall.com/docs/api/bulk-data
- Scryfall orientações de acesso: https://scryfall.com/docs/faqs/i-m-having-trouble-accessing-the-scryfall-api-or-i-m-blocked-17

### Cloudflare
- WebSocket hibernation: https://developers.cloudflare.com/durable-objects/best-practices/websockets/
- Boas práticas DO: https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/
- Lifecycle: https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/
- Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/
- DO pricing: https://developers.cloudflare.com/durable-objects/platform/pricing/
- Containers pricing (fallback, não MVP): https://developers.cloudflare.com/containers/platform/pricing/

### Referência conceitual e limites
- Manafold — site público: https://playmanafold.com/
- Termos do Manafold: https://playmanafold.com/terms (código e assets proprietários; usar apenas observação da experiência funcional e criar design distinto).

---

**Encerramento:** a primeira entrega não é uma UI bonita nem um servidor rodando na nuvem. É comprovar que a tecnologia que escolhemos permite quatro jogadores, manter suas informações privadas e executar/restaurar regras corretas. A partir disso, construir o cliente mais agradável possível para nossa mesa de amigos — com menos peso e mais tempo jogando.
