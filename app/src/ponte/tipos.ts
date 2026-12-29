// Contrato único do motor: o Windows (Tauri/Rust) e o Android (Kotlin) respondem exatamente com estes formatos.
export interface Diagnostico {
  sistema: string; maquina: string; ligado_ha_s: number; cpu_nome: string; cpu_nucleos: number; cpu_uso: number;
  memoria: { total: number; usada: number; disponivel: number; percentual: number };
  temperatura_max: number | null; sensores: { nome: string; celsius: number }[];
  /** Android 10+: estado térmico que o próprio sistema calcula para este modelo (0 normal … 6 desligando) e a folga (1.0 = limite) */
  termico?: { estado: number; folga?: number } | null;
  bateria: { nivel: number; estado: string; saude: number } | null;
  discos: { nome: string; ponto: string; tipo: string; sistema: string; total: number; livre: number; percentual_usado: number; saude: string }[];
  processos: { pid: number; nome: string; cpu: number; memoria: number; tempo_uso_s?: number }[];
  // campos novos (o Android antigo pode não mandar)
  swap_total?: number; swap_usado?: number; processos_total?: number;
  rede?: { recebido: number; enviado: number; interfaces: number; tipo?: string; internet?: boolean; vpn?: boolean; velocidade_mbps?: number; sinal?: number };
  /** true quando o Android não deixa ler a carga real e o número é estimado pela frequência dos núcleos */
  cpu_estimado?: boolean;
  /** Android: fabricante/modelo do chipset e a frequência de cada núcleo (agora e máxima, em MHz). O Windows não manda: o cartão usa só o nome do processador. */
  chipset?: { fabricante?: string; modelo?: string; hardware?: string; placa?: string; nucleos?: { n: number; atual_mhz: number; max_mhz: number }[] };
}
export interface Video {
  suportado: boolean; gpu_nome: string; gpu_uso: number | null; vram_usada: number | null; vram_total: number | null; gpu_temp: number | null;
  taxa_hz: number | null; resolucao: string | null; rede_tipo: string | null; rede_nome: string | null; rede_mbps: number | null; sinal: number | null; ping_ms: number | null;
}
export interface GrupoDuplicado { sha256: string; bytes: number; caminhos: string[]; desperdicio: number }
export interface Movimento { de: string; para: string; motivo: string }
export interface ResultadoDeMovimento { movidos: Movimento[]; falhas: string[]; simulacao: boolean }
export interface ResultadoDeLimpeza { apagados: number; liberado_bytes: number; falhas: string[]; simulacao: boolean }
export interface ResultadoOtimizacao {
  limpeza: ResultadoDeLimpeza; memoria: { suportado: boolean; processos_ajustados: number; liberado_bytes: number; nota: string };
  ram_antes: number; ram_depois: number;
}
export interface ResumoVarredura { arquivos: number; bytes: number; categorias: Record<string, [number, number]> }
export interface Arquivo { caminho: string; nome: string; extensao: string; categoria: string; bytes: number; modificado: number }

export type Categoria = "imagens" | "videos" | "audios" | "documentos" | "planilhas" | "apresentacoes" | "compactados" | "instaladores" | "codigo" | "outros";
export type Acao = { tipo: "mover"; destino: string } | { tipo: "quarentena" };
export interface Regra {
  id: string; nome: string; ativa: boolean;
  condicoes: { extensoes: string[]; categorias: Categoria[]; nome_contem: string | null; tamanho_min: number | null; tamanho_max: number | null; parado_dias_min: number | null };
  acao: Acao;
}

export interface PastaConhecida { id: string; rotulo: string; caminho: string }
export interface ConteudoCompactado { itens: number; bytes: number; nomes: string[]; tamanhos?: number[]; formato: string; /** ZIP com senha: a tela pede a senha antes de extrair */ protegido?: boolean }
export interface ProgressoAtualizacao { estado: "parada" | "baixando" | "pronta" | "erro"; feitos: number; total: number; erro: string }
export interface ProgressoArquivo { fase: string; atual: string; feitos: number; total: number }
export interface ResultadoExtracao { destino: string; arquivos: number; bytes: number; pulados: string[] }
export interface EstadoProtecao {
  suportado: boolean; antivirus_ligado: boolean | null; tempo_real_ligado: boolean | null; assinaturas_dias: number | null;
  firewall: [string, boolean][]; nota: string;
  /** Android: verificações do aparelho (bloqueio de tela, Play Protect, patch…). `config` abre a tela certa do sistema. */
  itens?: { rotulo: string; ok: boolean | null; detalhe: string; config: string | null }[];
}
export interface Achado { caminho: string; nivel: "alto" | "medio" | "baixo"; motivo: string }
export interface ResultadoVerificacao { analisados: number; achados: Achado[] }
export interface ProgramaInicial { nome: string; comando: string; origem: string }
export interface ItemInicio {
  id: string; nome: string; comando: string; origem: string; local: string; ligado: boolean;
  impacto: "alto" | "medio" | "baixo" | "nao_medido"; atraso_ms: number | null; protegido: boolean;
}
export interface Inicializacao {
  suportado: boolean; boot_ms: number | null; boot_quando: string | null; historico_ms: number[];
  itens: ItemInicio[]; economia_possivel_ms: number; nota: string;
}
export interface VolumeDisco { letra: string; rotulo: string; sistema_arquivos: string; total: number; livre: number; tipo: "HDD" | "SSD" | "Desconhecido" }
export interface AnaliseDisco { letra: string; tipo: string; fragmentado_pct: number | null; acao: "desfragmentar" | "trim" | "nada" | "automatico"; motivo: string }
export interface ResultadoDisco { letra: string; acao: string; resumo: string }
export interface EstadoRam { total: number; disponivel: number; percentual: number; maiores: { pid: number; nome: string; memoria: number }[] }
export interface AlvoDeLimpeza { id: string; rotulo: string; pasta: string }
export interface ItemLimpeza { caminho: string; bytes: number; alvo: string }
export interface PlanoDeLimpeza { total_bytes: number; arquivos: number; por_alvo: [string, number][]; itens: ItemLimpeza[] }
export interface InicioPeloMenu { modo: "escolher" | "aqui" | "abrir"; arquivo: string }

/** Documento que o leitor vai abrir. `caminho` é um arquivo que o app consegue ler (no Android, de fora vem como cópia temporária). */
export interface DocumentoAberto {
  caminho: string; nome: string;
  /** veio de outro app: é uma cópia temporária, o original não é alterado */
  externo: boolean;
  /** outras imagens da mesma pasta, para passar de uma para outra (só quando aberto pela lista de arquivos) */
  galeria?: { caminho: string; nome: string; bytes?: number }[];
}
/** Leitor de documentos: o mesmo contrato no Windows (Tauri) e no Android. */
export interface MotorDocumentos {
  /** arquivo que outro app mandou abrir com o Vlop Clean (Android); entrega uma vez */
  pedido?(): Promise<DocumentoAberto | null>;
  /** a pessoa escolhe um documento no seletor do sistema */
  escolher(): Promise<DocumentoAberto | null>;
  ler(caminho: string): Promise<Uint8Array>;
  gravar(caminho: string, dados: Uint8Array): Promise<void>;
  /** guarda uma cópia no aparelho (Android: pasta Downloads/Vindex; Windows: a pessoa escolhe onde). Devolve onde ficou ou null se cancelou. */
  salvarCopia(dados: Uint8Array, nome: string): Promise<string | null>;
  /** Android: folha de compartilhar do sistema (no Windows não existe: o leitor oferece salvar cópia e mostrar na pasta). */
  compartilhar?(dados: Uint8Array, nome: string, mime: string): Promise<void>;
  /** Android: imprime o PDF pelo serviço de impressão. */
  imprimirPdf?(dados: Uint8Array, nome: string): Promise<void>;
  /** Imprime uma página HTML (Android: serviço de impressão; Windows: diálogo de impressão). */
  imprimirHtml(html: string, nome: string): Promise<void>;
}

/** O que cada plataforma sabe fazer; a interface esconde o que não existe. */
export interface Recursos {
  extrair: boolean; defender: boolean; inicializacao: boolean;
  /** Windows: inicialização, otimização de disco e RAM em uma aba só */
  desempenho: boolean; abrirPasta: boolean;
  /** abre arquivos com o programa padrão */
  abrirArquivos: boolean;
  /** o leitor de documentos (PDF, Word, Excel, PowerPoint, texto) está disponível */
  leitor: boolean;
  /** o aparelho tem folha de compartilhar (Android); no Windows o botão vira “Mostrar na pasta” */
  compartilhar: boolean;
  /** verificar arquivos suspeitos nas pastas (Windows e Android) */
  arquivosSuspeitos: boolean;
  /** verificar os apps instalados (Android) */
  verificarApps: boolean;
  /** instalar e atualizar os apps da Vetorial Tech conferindo origem, assinatura e hash (Android) */
  suite: boolean;
  /** o app pede permissões ao Android antes de usar */
  permissoes: boolean;
  /** o app se atualiza baixando o APK e abrindo a instalação */
  atualizaSozinho: boolean;
  /** lista de programas/apps com desinstalação em um clique */
  desinstalar: boolean;
  /** depois de desinstalar, procura e apaga as sobras (Windows) */
  restosDeProgramas: boolean;
  /** desinstalar sem janelas quando o programa permite (Windows) */
  desinstalarSilencioso: boolean;
}
export interface Permissao { id: string; rotulo: string; motivo: string; obrigatoria: boolean; concedida: boolean }

export interface DadosDoAparelho {
  fabricante: string; modelo: string; android: string; sdk: number; patch: string; chip: string; arquitetura: string;
  largura: number; altura: number; densidade: number; hz: number; hz_max: number;
  /** false no Android 14 ou mais novo: o sistema não deixa um app encerrar os outros */
  pode_encerrar_apps: boolean;
}
export type TipoDeTeste = "processador" | "memoria" | "armazenamento";
/** valor: MB/s (processador com todos os núcleos e armazenamento) ou GB/s (memória) */
export interface ResultadoTeste { tipo: TipoDeTeste; valor: number; um_nucleo?: number; nucleos?: number }
export interface Armazenamento { rotulo: string; caminho: string; total: number; livre: number }
export interface ItemDePasta { nome: string; caminho: string; pasta: boolean; bytes: number; modificado: number; categoria: string; itens: number }
export interface Listagem { caminho: string; pai: string | null; itens: ItemDePasta[]; truncado: boolean }

export interface Motor {
  plataforma: "windows" | "android" | "demonstracao";
  /** no computador, o sistema por baixo (muda os textos): "windows" é também o Vlop Clean de mesa no Linux */
  sistema?: "windows" | "linux";
  recursos: Recursos;
  diagnostico(processos?: number): Promise<Diagnostico>;
  /** só no Windows: placa de vídeo, tela e conexão (usado pelo widget) */
  video?(): Promise<Video>;
  otimizarTudo(simulacao?: boolean): Promise<ResultadoOtimizacao>;
  escolherPasta(): Promise<string | null>;
  varrer(raizes: string[]): Promise<ResumoVarredura>;
  duplicados(raizes: string[], minBytes?: number): Promise<GrupoDuplicado[]>;
  gigantes(raizes: string[], minBytes?: number, paradoDias?: number): Promise<Arquivo[]>;
  organizarCategorias(raizes: string[], simulacao: boolean): Promise<ResultadoDeMovimento>;
  aplicarRegras(raizes: string[], regras: Regra[], simulacao: boolean): Promise<ResultadoDeMovimento>;
  duplicadoParaQuarentena(raizes: string[], manter: string, simulacao: boolean): Promise<ResultadoDeMovimento>;
  desfazer(movidos: Movimento[]): Promise<ResultadoDeMovimento>;
  alvosDeLimpeza(): Promise<AlvoDeLimpeza[]>;
  planejarLimpeza(alvos: string[]): Promise<PlanoDeLimpeza>;
  executarLimpeza(alvos: string[], simulacao?: boolean): Promise<{ apagados: number; liberado_bytes: number; falhas: string[]; simulacao: boolean }>;
  /** Widget de desempenho sempre visível: janelinha no Windows, painel flutuante no Android. */
  painel?: { estado(): Promise<{ ligado: boolean; permissao: boolean }>; alternar(): Promise<{ ligado: boolean; permissao: boolean }> };
  /** Widgets da tela inicial do Android: pede ao sistema para fixar o modelo escolhido. */
  widgets?: { fixar(tipo: string): Promise<{ mensagem: string }> };
  /** Só no Android: dados do aparelho e testes curtos de desempenho. */
  aparelho?: { dados(): Promise<DadosDoAparelho>; testar(tipo: TipoDeTeste): Promise<ResultadoTeste> };
  otimizarMemoria(): Promise<{ suportado: boolean; processos_ajustados: number; liberado_bytes: number; nota: string }>;
  pastasConhecidas(): Promise<PastaConhecida[]>;
  escolherArquivo(): Promise<string | null>;
  /** Windows: escolhe vários arquivos de uma vez (para compactar). */
  escolherItens?(): Promise<string[]>;
  listarCompactado(origem: string, senha?: string): Promise<ConteudoCompactado>;
  pastaSugerida(origem: string): Promise<string>;
  extrair(origem: string, destino: string, senha?: string, selecionados?: string[]): Promise<ResultadoExtracao>;
  /** Cria ZIP, 7z ou TAR.GZ (ZIP e 7z aceitam senha); consulta o andamento de extrair/compactar; cancela. */
  compactar?(origens: string[], destino: string, formato: "zip" | "7z" | "tgz", senha?: string): Promise<{ destino: string; arquivos: number; bytes: number }>;
  progressoArquivo?(): Promise<ProgressoArquivo>;
  cancelarArquivo?(): Promise<void>;
  inicioPeloMenu(): Promise<InicioPeloMenu | null>;
  /** Só no Android: pinta o fundo das barras do sistema com a cor do tema escolhido. */
  corDasBarras?(fundo: string): Promise<void>;
  /** Só no Android: pergunta se o Vlop Clean deve ser o gerenciador principal de arquivos. */
  principal?: { perguntar(): Promise<boolean>; responder(usar: boolean): Promise<void> };
  /** Leitor e editor de documentos. */
  documentos?: MotorDocumentos;
  /** Só no Android: pasta que outro app (o RoyalHub) pediu para abrir; entrega uma vez. */
  pastaPedida?(): Promise<string | null>;
  abrirPasta(caminho: string): Promise<void>;
  // explorador de arquivos
  armazenamentos(): Promise<Armazenamento[]>;
  listarPasta(caminho: string, ocultos?: boolean): Promise<Listagem>;
  recentes(raizes: string[], limite?: number): Promise<ItemDePasta[]>;
  colecao(raizes: string[], categoria: string, limite?: number): Promise<ItemDePasta[]>;
  buscarNome(caminho: string, texto: string): Promise<ItemDePasta[]>;
  novaPasta(caminho: string, nome: string): Promise<string>;
  renomear(caminho: string, nome: string): Promise<string>;
  paraLixeira(caminhos: string[]): Promise<ResultadoDeMovimento>;
  /** Exclui de vez, sem lixeira. */
  apagarDeVez(caminhos: string[]): Promise<{ apagados: number; falhas: string[] }>;
  /** Pastas “Vindex-Quarentena” dentro das raízes. */
  quarentenas(raizes: string[]): Promise<ItemDePasta[]>;
  /** abrir um arquivo com o programa padrão (Windows); no Android ainda não */
  abrirArquivo(caminho: string): Promise<void>;
  /** Só no Android: folha de compartilhar do sistema com um ou vários arquivos que já estão no aparelho. */
  compartilharArquivos?(caminhos: string[]): Promise<void>;
  abrirLink(url: string): Promise<void>;
  estadoProtecao(): Promise<EstadoProtecao>;
  defenderVarrer(pasta?: string): Promise<{ resumo: string }>;
  verificarArquivos(raizes: string[]): Promise<ResultadoVerificacao>;
  programasIniciais(): Promise<ProgramaInicial[]>;
  /** Windows: tempo de boot e programas que iniciam com o Windows, com o impacto de cada um. */
  inicializacao(): Promise<Inicializacao>;
  /** Windows: liga ou desliga um programa da inicialização (reversível; nada é apagado). */
  definirInicio(local: string, nome: string, ligado: boolean): Promise<string>;
  /** Windows: discos fixos com o tipo (HDD/SSD). */
  discos(): Promise<VolumeDisco[]>;
  analisarDisco(letra: string): Promise<AnaliseDisco>;
  /** HDD desfragmenta quando precisa; SSD faz TRIM; o resto o Windows decide. */
  otimizarDisco(letra: string): Promise<ResultadoDisco>;
  ramEstado(quantos?: number): Promise<EstadoRam>;
  verificarHosts(): Promise<string[]>;
  permissoes(): Promise<Permissao[]>;
  pedirPermissao(id: string): Promise<void>;
  abrirConfiguracao(id: string): Promise<void>;
  verificarApps(): Promise<ResultadoVerificacao>;
  /** Android: baixa o APK, confere o SHA-256 e abre a confirmação de instalação. */
  instalarAtualizacao(url: string, sha256: string): Promise<void>;
  /** Atualização em duas etapas: baixa com andamento e só instala quando a pessoa escolher. */
  baixarAtualizacao(url: string, sha256: string, tamanho: number): Promise<void>;
  progressoAtualizacao(): Promise<ProgressoAtualizacao>;
  instalarBaixada(): Promise<void>;
  /** Android: os apps da suíte Vetorial Tech e o que está instalado de cada um. */
  appsDaSuite(): Promise<AppSuite[]>;
  /** Android: baixa do GitHub oficial, confere pacote, assinatura e SHA-256, e instala. */
  instalarDaSuite(pacote: string, url: string, sha256: string): Promise<void>;
  /** Android: avalia os APKs soltos nas pastas (sem instalar). */
  verificarApks(raizes: string[]): Promise<ResultadoVerificacao>;
  /** Android: lista dos apps instalados pelo usuário, para o alerta de app novo. */
  appsInstalados(): Promise<AppInstalado[]>;
  /** Windows: programas instalados. Android: apps instalados pela pessoa. */
  programas(): Promise<ProgramaInstalado[]>;
  /** Windows: roda o desinstalador e devolve as sobras. Android: abre a confirmação do sistema (um toque). */
  desinstalarPrograma(id: string, silencioso: boolean): Promise<ResultadoDesinstalar>;
  /** Windows: apaga as sobras que o Vlop Clean achou para esse programa. */
  limparRestos(id: string): Promise<ResultadoRestos>;
  /** Windows: abre a pasta do programa. Android: abre as informações do app no sistema. */
  detalhesPrograma(id: string, local: string): Promise<void>;
}

export interface ProgramaInstalado { id: string; nome: string; editora: string; versao: string; bytes: number; instaladoEm: string; local: string; sistema: boolean; silencioso: boolean; /** Android: PNG em base64 do ícone do app */ icone?: string }
export interface RestoDePrograma { caminho: string; bytes: number; tipo: "pasta" | "registro" }
export interface ResultadoDesinstalar { removido: boolean; codigo: number | null; restos: RestoDePrograma[] }
export interface ResultadoRestos { apagados: number; bytes: number; falhas: string[] }

export interface AppInstalado { pacote: string; nome: string; versao: string; foraDaLoja: boolean; instaladoEm: number }

export interface AppSuite { pacote: string; nome: string; repo: string; instalado: boolean; versao: string; instaladoPeloVindex: boolean; /** quando foi instalada/atualizada (ms) */ atualizadoEm?: number }
