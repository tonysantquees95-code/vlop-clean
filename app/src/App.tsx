import { instalarVoltar, registrarVoltar } from "./voltar";
import { Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { avaliar } from "./trava";
import { TelaConfirmando, TelaTesteAcabou } from "./telas/Trava";
import { gravarVisto, lerVisto, aparelhoLocal, buscarPedidos, guardarSessao, responderPedido, sair, sessaoGuardada, verificar, ErroConta, SERVIDOR, type Sessao } from "./conta";
import { pastasSalvas, useMotor } from "./estado";
import { AtualizacaoAviso } from "./AtualizacaoAviso";
import { BUILD, haNovaVersao, precisaConferir, procurarVersao, type InfoVersao, appDoVindexial } from "./atualizacao";
import { devePassar } from "./autoOrganizar";
import { useAjustes } from "./usarAjustes";
import { FUNDO_DAS_BARRAS_ORIGINAL, temaPronto } from "./ajustes";
import { Icone, type NomeIcone } from "./icones";
import { AjustesTela } from "./telas/Ajustes";
import { TelaDePermissoes, usePermissoes } from "./telas/Permissoes";
import type { DocumentoAberto, Movimento } from "./ponte";
import { leitorAbre } from "./leitor/formatos";
import { nomeDoArquivo } from "./formato";

// o leitor (PDF, Word, Excel…) só é carregado quando alguém abre um documento
const Leitor = lazy(() => import("./leitor/Leitor"));
import { executarPedido } from "./ponteVenus";
import { Arquivos } from "./telas/Arquivos";
import { Conta } from "./telas/Conta";
import { Descompactar } from "./telas/Descompactar";
import { MinhaConta } from "./telas/MinhaConta";
import { Otimizar } from "./telas/Otimizar";
import { Desempenho } from "./telas/Desempenho";
import { Painel } from "./telas/Painel";
import { RegrasTela } from "./telas/Regras";
import { Seguranca } from "./telas/Seguranca";
import { Desinstalar } from "./telas/Desinstalar";
import { atualizarSuiteAuto } from "./telas/SuiteApps";
import { gerarRelatorio } from "./telas/RelatorioSeguranca";
import { conferirNovos, relatorioSalvo, relatorioVencido } from "./relatorio";
import { Cofre } from "./telas/Cofre";
import type { InicioPeloMenu } from "./ponte";
import { Aviso } from "./ui";
import { precisaApresentar } from "./apresentacao";
import { lerVisto as lerNovidadesVistas, novasDesde, type Novidade } from "./novidades";
import { Apresentacao } from "./telas/Apresentacao";
import { Novidades } from "./telas/Novidades";
import { LogoVivo } from "./logo";
import { BarraSuite, useRecolhida } from "./BarraSuite";
import { Widgets } from "./telas/Widgets";
import { PdfTela } from "./telas/Pdf";
import { PerguntaPrincipal } from "./telas/Principal";
import { useT, t as tx, tf } from "./i18n";

const ABAS: readonly { id: string; rotulo: string; icone: NomeIcone }[] = [
  { id: "painel", rotulo: "Painel", icone: "painel" },
  { id: "otimizar", rotulo: "Otimizar", icone: "otimizar" },
  { id: "desempenho", rotulo: "Desempenho", icone: "desempenho" },
  { id: "widgets", rotulo: "Widgets", icone: "widgets" },
  { id: "arquivos", rotulo: "Arquivos", icone: "arquivos" },
  { id: "pdf", rotulo: "PDF", icone: "pdf_doc" },
  { id: "regras", rotulo: "Regras", icone: "regras" },
  { id: "descompactar", rotulo: "Descompactar", icone: "descompactar" },
  { id: "apps", rotulo: "Desinstalar", icone: "apps" },
  { id: "seguranca", rotulo: "Segurança", icone: "seguranca" },
  { id: "cofre", rotulo: "Cofre", icone: "cofre" },
  { id: "ajustes", rotulo: "Ajustes", icone: "ajustes" },
  { id: "conta", rotulo: "Conta", icone: "conta" }
] as const;
type IdAba = "painel" | "otimizar" | "desempenho" | "widgets" | "arquivos" | "pdf" | "regras" | "descompactar" | "apps" | "seguranca" | "cofre" | "ajustes" | "conta";

/** No Android, o fundo atrás das barras do sistema acompanha o tema. */
function useBarrasDoTema() {
  const motor = useMotor();
  const [{ tema }] = useAjustes();
  useEffect(() => { void motor.corDasBarras?.(temaPronto(tema)?.fundo ?? FUNDO_DAS_BARRAS_ORIGINAL).catch(() => { /* app antigo sem o recurso */ }); }, [motor, tema]);
}

export function App() {
  const t = useT();
  const motor = useMotor();
  useBarrasDoTema();
  const demo = motor.plataforma === "demonstracao";
  const aparelho = aparelhoLocal(motor.plataforma);
  const [sessao, setSessao] = useState<Sessao | null>(sessaoGuardada);
  const [aba, setAba] = useState<IdAba>("painel");
  const [inicio, setInicio] = useState<InicioPeloMenu | null>(null);
  // aberto pelo menu do botão direito ("Extrair com o Vlop Clean…"): vai direto para Descompactar
  // documento aberto no leitor do Vlop Clean (toque num PDF/Word/Excel em outro app, duplo clique no Windows, seletor ou Arquivos)
  const [docAberto, setDocAberto] = useState<DocumentoAberto | null>(null);
  useEffect(() => {
    void motor.inicioPeloMenu().then((i) => {
      if (!i) return;
      if (i.modo === "abrir") setDocAberto({ caminho: i.arquivo, nome: nomeDoArquivo(i.arquivo), externo: false });
      else { setInicio(i); setAba("descompactar"); }
    }).catch(() => undefined);
  }, [motor]);
  // Android: outro app mandou abrir um documento com o Vlop Clean; vale ao abrir e quando o app volta para a frente
  useEffect(() => {
    const pedido = motor.documentos?.pedido;
    if (!pedido) return;
    const ver = () => { void pedido().then((d) => { if (d) setDocAberto(d); }).catch(() => undefined); };
    ver();
    document.addEventListener("visibilitychange", ver);
    window.addEventListener("focus", ver);
    return () => { document.removeEventListener("visibilitychange", ver); window.removeEventListener("focus", ver); };
  }, [motor]);
  // Windows: arrastar um documento para a janela abre no leitor
  useEffect(() => {
    if (motor.plataforma !== "windows") return;
    let desligar: (() => void) | undefined; let vivo = true;
    void import("@tauri-apps/api/webview").then(async ({ getCurrentWebview }) => {
      const un = await getCurrentWebview().onDragDropEvent((e) => {
        if (e.payload.type !== "drop") return;
        const caminho = e.payload.paths.find((p) => leitorAbre(nomeDoArquivo(p)));
        if (caminho) setDocAberto({ caminho, nome: nomeDoArquivo(caminho), externo: false });
      });
      if (vivo) desligar = un; else un();
    }).catch(() => undefined);
    return () => { vivo = false; desligar?.(); };
  }, [motor]);
  // o RoyalHub abre o Vlop Clean direto na pasta dos jogos: vale ao abrir e quando o app volta para a frente
  const [pastaPedida, setPastaPedida] = useState<string | null>(null);
  useEffect(() => {
    if (!motor.pastaPedida) return;
    const ver = () => { void motor.pastaPedida?.().then((p) => { if (p) { setPastaPedida(null); window.setTimeout(() => setPastaPedida(p), 0); setAba("arquivos"); } }).catch(() => undefined); };
    ver();
    document.addEventListener("visibilitychange", ver);
    window.addEventListener("focus", ver);
    return () => { document.removeEventListener("visibilitychange", ver); window.removeEventListener("focus", ver); };
  }, [motor]);
  // atalho do Painel: abre a aba Arquivos já numa coleção (Recentes, Fotos…) ou pasta (Downloads)
  const [colecaoPedida, setColecaoPedida] = useState<string | null>(null);
  const abrirArquivos = (o: { colecao?: string; pasta?: string }) => {
    setColecaoPedida(null); setPastaPedida(null);
    window.setTimeout(() => { if (o.colecao) setColecaoPedida(o.colecao); else if (o.pasta) setPastaPedida(o.pasta); }, 0);
    setAba("arquivos");
  };
  const [ultimoPedido, setUltimoPedido] = useState("");
  const [menu, setMenu] = useState(false);
  const [recolhida, recolher] = useRecolhida();
  // botão voltar do aparelho: fecha o menu, sobe de pasta ou volta ao Painel; só depois pede um segundo toque para sair
  const [saindo, setSaindo] = useState(false);
  useEffect(() => { instalarVoltar(() => { setSaindo(true); window.setTimeout(() => setSaindo(false), 2500); }); }, []);
  useEffect(() => registrarVoltar(1, () => { if (aba !== "painel") { setAba("painel"); return true; } return false; }), [aba]);
  useEffect(() => (menu ? registrarVoltar(3, () => { setMenu(false); return true; }) : undefined), [menu]);
  const [ajustes] = useAjustes();
  const permissoes = usePermissoes();
  const [permVistas, setPermVistas] = useState(() => { try { return localStorage.getItem("vindex.permissoes.vistas2") === "1"; } catch { return false; } });
  const [apresentar, setApresentar] = useState(() => precisaApresentar());
  const [novidades, setNovidades] = useState<Novidade[]>(() => { const v = lerNovidadesVistas(); return v === null ? [] : novasDesde(v); });
  const [nova, setNova] = useState<InfoVersao | null>(null);
  const [avisoAtualizacao, setAvisoAtualizacao] = useState("");
  const [alertaApps, setAlertaApps] = useState("");
  const [arrumado, setArrumado] = useState<Movimento[]>([]);
  const [baixarAgora, setBaixarAgora] = useState(0);
  const inicioToque = useRef<number | null>(null);
  const [perguntarPrincipal, setPerguntarPrincipal] = useState(false);
  useEffect(() => { void motor.principal?.perguntar().then(setPerguntarPrincipal).catch(() => undefined); }, [motor]);
  const pode = (id: string) => !!permissoes.lista?.find((p) => p.id === id)?.concedida;
  const arquivosLiberados = !motor.recursos.permissoes || pode("arquivos");
  const instalarLiberado = pode("instalar");

  /** Atualiza o próprio Vlop Clean: no Android baixa o APK e abre a instalação; no Windows abre o download do instalador. */
  const atualizar = useCallback(async (v: InfoVersao) => {
    setAvisoAtualizacao(motor.recursos.atualizaSozinho ? t("Baixando a versão nova…") : "");
    try {
      if (motor.recursos.atualizaSozinho) { await motor.instalarAtualizacao(v.url, v.sha256); setAvisoAtualizacao(motor.plataforma === "android" ? t("Pronto: toque em Instalar na tela do Android que abriu.") : t("Baixando a versão nova: o Vlop Clean vai fechar, atualizar e abrir de novo sozinho.")); }
      else await motor.abrirLink(`${SERVIDOR}/atualizacao?app=${appDoVindexial(motor.plataforma, motor.sistema)}&baixar=1`);
    } catch (e) { setAvisoAtualizacao(e instanceof Error ? e.message : typeof e === "string" ? e : t("Não consegui atualizar agora.")); }
  }, [motor, t]);

  // Procura versão nova ao abrir e a cada 6 horas; com "Atualizar sozinho" ligado já baixa e abre a instalação.
  useEffect(() => {
    if (demo || !BUILD || motor.plataforma === "demonstracao") return;
    let vivo = true;
    const ciclo = async () => {
      let ultimo = 0;
      try { ultimo = Number(localStorage.getItem("vindex.atualizacao.ultima") ?? 0); } catch { /* ok */ }
      if (!precisaConferir(ultimo, Date.now()) && !nova) return;
      try {
        const v = await procurarVersao(SERVIDOR, appDoVindexial(motor.plataforma, motor.sistema));
        try { localStorage.setItem("vindex.atualizacao.ultima", String(Date.now())); } catch { /* ok */ }
        if (!vivo || !v || !haNovaVersao(BUILD, v.numero)) return;
        setNova(v);
      } catch { /* sem internet: tenta no próximo ciclo */ }
    };
    void ciclo();
    const t = setInterval(() => void ciclo(), 30 * 60_000);
    return () => { vivo = false; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motor, demo, ajustes.autoAtualizar, instalarLiberado]);

  // Apps da suíte (Mayvis AI, RoyalHub, 15 Browser, Voxix, Vyntenial, Vetorial Drive): atualiza sozinho os que o Vlop Clean instalou, a cada 6 horas.
  useEffect(() => {
    if (demo || !motor.recursos.suite || !ajustes.autoAtualizar || !instalarLiberado) return;
    let vivo = true;
    const ciclo = async () => {
      let ultimo = 0;
      try { ultimo = Number(localStorage.getItem("vindex.suite.ultima") ?? 0); } catch { /* ok */ }
      if (!precisaConferir(ultimo, Date.now())) return;
      try {
        const feitos = await atualizarSuiteAuto(motor);
        try { localStorage.setItem("vindex.suite.ultima", String(Date.now())); } catch { /* ok */ }
        if (vivo && feitos.length) setAvisoAtualizacao(tf`Atualizando sozinho: ${feitos.join(", ")}.`);
      } catch { /* sem internet: tenta no próximo ciclo */ }
    };
    void ciclo();
    const t = setInterval(() => void ciclo(), 30 * 60_000);
    return () => { vivo = false; clearInterval(t); };
  }, [motor, demo, ajustes.autoAtualizar, instalarLiberado]);

  // Alerta de app novo instalado fora da loja e relatório da semana.
  useEffect(() => {
    if (demo || !motor.recursos.suite) return;
    let vivo = true;
    void (async () => {
      try {
        const novos = conferirNovos(await motor.appsInstalados()).filter((a) => a.foraDaLoja);
        if (!vivo) return;
        if (novos.length) setAlertaApps(tf`App novo instalado fora da loja e fora do Vlop Clean: ${novos.map((a) => a.nome).join(", ")}. Se não foi você, confira em Segurança.`);
        if (relatorioVencido(relatorioSalvo(), Date.now())) await gerarRelatorio(motor, novos.map((a) => a.nome));
      } catch { /* sem permissão ou sem leitura: tenta na próxima abertura */ }
    })();
    return () => { vivo = false; };
  }, [motor, demo]);

  // Organização automática: só depois de liberar os arquivos, e sempre com “Desfazer”.
  useEffect(() => {
    if (demo || !ajustes.autoOrganizar || !arquivosLiberados || (!sessao)) return;
    let ultimo = 0;
    try { ultimo = Number(localStorage.getItem("vindex.auto.ultima") ?? 0); } catch { /* ok */ }
    if (!devePassar(ultimo, Date.now())) return;
    const pastas = pastasSalvas();
    if (!pastas.length) return;
    let vivo = true;
    void motor.organizarCategorias(pastas, false).then((r) => {
      try { localStorage.setItem("vindex.auto.ultima", String(Date.now())); } catch { /* ok */ }
      if (vivo && r.movidos.length) setArrumado(r.movidos);
    }).catch(() => undefined);
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motor, demo, ajustes.autoOrganizar, arquivosLiberados, !!sessao]);

  const ocupado = useRef(false);

  const definir = (s: Sessao | null) => { guardarSessao(s); setSessao(s); };

  // Ao abrir: confere de novo o login e a licença no servidor.
  useEffect(() => {
    if (!sessao) return;
    verificar(sessao.token).then((licenca) => definir({ ...sessao, licenca })).catch((e) => { if (e instanceof ErroConta && e.status === 401) definir(null); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Trava de segurança: o recibo assinado do servidor é conferido aqui, sem internet. Sem recibo bom, o app não abre.
  const [relogio, setRelogio] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setRelogio(Date.now()), 60_000); return () => clearInterval(t); }, []);
  const estadoTrava = sessao ? avaliar(sessao.licenca.selo, relogio, lerVisto()) : null;
  useEffect(() => { if (estadoTrava && estadoTrava.tipo !== "validar_online") gravarVisto(relogio); }, [estadoTrava?.tipo, relogio]);
  const revalidar = async () => { if (!sessao) return; try { definir({ ...sessao, licenca: await verificar(sessao.token) }); setRelogio(Date.now()); } catch (e) { if (e instanceof ErroConta && e.status === 401) definir(null); } };

  // Ponte da Mayvis AI: enquanto o Vlop Clean está aberto e com licença, busca e executa os pedidos de voz.
  const liberado = !!sessao?.licenca.acesso && sessao.licenca.apps?.vindex !== false;
  useEffect(() => {
    if (!sessao || !liberado || demo) return;
    let vivo = true;
    const ciclo = async () => {
      if (ocupado.current) return;
      ocupado.current = true;
      try {
        for (const p of await buscarPedidos(sessao.token, motor.plataforma)) {
          let r: { ok: boolean; resumo: string; dados?: unknown };
          try { r = await executarPedido(motor, p.comando); } catch (e) { r = { ok: false, resumo: e instanceof Error ? e.message : String(e) }; }
          await responderPedido(sessao.token, p.id, r);
          if (vivo) setUltimoPedido(tf`Mayvis AI pediu “${p.comando === "otimizar" ? "otimizar" : tx("diagnóstico")}”: ${r.resumo}`);
        }
      } catch (e) {
        if (e instanceof ErroConta && e.status === 401 && vivo) definir(null);
      } finally { ocupado.current = false; }
    };
    void ciclo();
    const t = setInterval(() => void ciclo(), 5000);
    return () => { vivo = false; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessao?.token, liberado, motor]);

  if (apresentar) return <Apresentacao aoConcluir={(soTermos) => { if (!soTermos) setNovidades([]); setApresentar(false); }} />;
  if (!demo && !sessao) return <Conta aparelho={aparelho} aoEntrar={definir} />;
  // ler um documento não depende de internet: mesmo com a licença pedindo para confirmar online (ex.: sem rede há muitos dias), o leitor abre
  if (docAberto && sessao && estadoTrava?.tipo === "validar_online") return <Suspense fallback={null}><Leitor doc={docAberto} aoFechar={() => setDocAberto(null)} /></Suspense>;
  if (!demo && sessao && estadoTrava?.tipo === "validar_online") return <TelaConfirmando motivo={estadoTrava.motivo} aoVerificar={revalidar} aoSair={() => { void sair(sessao.token); definir(null); }} />;
  if (!demo && sessao && estadoTrava?.tipo === "teste_acabou") return <TelaTesteAcabou sessao={sessao} aoVerificar={revalidar} aoSair={() => { void sair(sessao.token); definir(null); }} />;
  const lista = permissoes.lista;
  const faltaObrigatoria = !!lista?.some((p) => p.obrigatoria && !p.concedida);
  const faltaOpcional = !!lista?.some((p) => !p.obrigatoria && !p.concedida);
  if (motor.recursos.permissoes && lista && (faltaObrigatoria || (!permVistas && faltaOpcional))) {
    return <TelaDePermissoes aoContinuar={() => { setPermVistas(true); try { localStorage.setItem("vindex.permissoes.vistas2", "1"); } catch { /* ok */ } void permissoes.atualizar(); }} />;
  }
  const ir = (id: string) => setAba(id as IdAba);
  const telas: Record<IdAba, ReactNode> = {
    painel: <Painel ir={ir} abrirArquivos={abrirArquivos} />,
    otimizar: <Otimizar />,
    desempenho: <Desempenho />,
    widgets: <Widgets />,
    arquivos: <Arquivos abrirEm={pastaPedida} abrirColecao={colecaoPedida} aoAbrirDocumento={setDocAberto} />,
    pdf: <PdfTela />,
    regras: <RegrasTela />,
    descompactar: <Descompactar inicio={inicio} aoUsarInicio={() => setInicio(null)} />,
    apps: <Desinstalar />,
    seguranca: <Seguranca />,
    cofre: <Cofre sessao={sessao} />,
    ajustes: <AjustesTela aoAtualizar={async (v) => { setNova(v); setBaixarAgora(v.numero); }} nova={nova} />,
    conta: sessao ? <MinhaConta sessao={sessao} aoAtualizar={definir} aoSair={() => { void sair(sessao.token); definir(null); }} /> : <Aviso>{t("Modo demonstração: entre no app para ver sua conta.")}</Aviso>
  };
  const abas = ABAS.filter((a) => (a.id !== "descompactar" || motor.recursos.extrair) && (a.id !== "apps" || motor.recursos.desinstalar) && (a.id !== "desempenho" || motor.recursos.desempenho || !!motor.aparelho) && (a.id !== "widgets" || !!motor.widgets || !!motor.painel));
  const ir2 = (id: string) => { setAba(id as IdAba); setMenu(false); };
  const aoTocar = (e: TouchEvent) => { const t = e.touches[0]; inicioToque.current = t && t.clientX < 24 ? t.clientX : null; };
  const aoSoltar = (e: TouchEvent) => { const t = e.changedTouches[0]; const i = inicioToque.current; inicioToque.current = null; if (t && i != null && t.clientX - i > 60) setMenu(true); };
  const doMenu = {
    nome: "Vlop Clean", sub: "Universal Tools", aba, logo: <LogoVivo tam={42} />,
    itens: abas.map((a) => ({ id: a.id, rotulo: t(a.rotulo), icone: <Icone nome={a.icone} tam={19} /> })),
    grupos: [[tx("Meu aparelho"), ["painel", "otimizar", "desempenho", "widgets"]], [tx("Arquivos"), ["arquivos", "pdf", "regras", "descompactar", "apps"]], [tx("Proteção e conta"), ["seguranca", "cofre", "ajustes", "conta"]]] as const,
    atalhos: ([["otimizar", tx("Otimizar")], ["arquivos", tx("Arquivos")], ["pdf", "PDF"], ["seguranca", tx("Segurança")]] as const).flatMap(([id, rotulo]) => abas.filter((a) => a.id === id).map((a) => ({ rotulo: t(rotulo), icone: <Icone nome={a.icone} tam={20} />, fazer: () => ir2(a.id) }))),
    rodape: BUILD ? `${t("Versão")} 1.${BUILD}` : t("Versão de desenvolvimento")
  };
  return (
    <div onTouchStart={aoTocar} onTouchEnd={aoSoltar} className="casca mx-auto flex min-h-dvh max-w-7xl">
      {novidades.length > 0 && <Novidades itens={novidades} aoFechar={() => setNovidades([])} />}
      {/* só depois da apresentação, das permissões e das novidades, e sem atrapalhar quem abriu um documento */}
      {perguntarPrincipal && !novidades.length && !docAberto && <PerguntaPrincipal aoFechar={() => setPerguntarPrincipal(false)} />}
      {docAberto && <Suspense fallback={null}><Leitor doc={docAberto} aoFechar={() => setDocAberto(null)} /></Suspense>}
      {/* menu padrão da suíte: fixo no computador, recolhido no tablet */}
      <BarraSuite {...doMenu} ir={ir2} recolhida={recolhida} aoRecolher={recolher} className="barra-fixa !hidden sm:!flex" />
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col px-4 pb-8 pt-4">
      <header className="mb-4 flex items-start justify-between gap-2 sm:justify-end">
        {/* padrão da suíte no celular: a marca no canto de cima e o botão do menu logo abaixo dela */}
        <div className="flex min-w-0 items-center gap-3 sm:hidden">
          <div className="flex flex-none flex-col items-center gap-1">
            <LogoVivo tam={48} />
            <button onClick={() => setMenu(true)} aria-label={t("Abrir menu")} aria-haspopup="dialog" className="menu-vidro grid h-10 w-12 place-items-center rounded-xl text-texto"><Icone nome="menu" /></button>
          </div>
          <div className="min-w-0"><div className="text-lg font-semibold leading-tight tracking-wide">Vlop Clean</div><div className="text-[11px] text-suave">Universal Tools</div></div>
        </div>
        {sessao ? <button onClick={() => setAba("conta")} aria-label={t("Minha conta")} className="grid size-10 flex-none place-items-center rounded-full bg-neon/15 text-sm font-semibold text-neon">{(sessao.nome || sessao.email || "V").trim().charAt(0).toUpperCase()}</button> : <span />}
      </header>
      {demo && <div className="mb-3"><Aviso>{t("Modo demonstração: os números são de exemplo. Instale o Vlop Clean no Windows ou no Android para ler o seu aparelho de verdade.")}</Aviso></div>}
      {sessao && !liberado && <div className="mb-3"><Aviso tom="erro">{t(sessao.licenca.acesso ? "O seu plano não inclui o Vlop Clean. Na aba Conta você vê os planos que incluem." : "A licença do seu Vetorial ID não está ativa. Abra a aba Conta para renovar ou assinar.")}</Aviso></div>}
      {sessao && liberado && sessao.licenca.renovar && <div className="mb-3"><Aviso>{t("Sua licença está perto de vencer. Renove pela Mayvis AI.")}</Aviso></div>}
      {ultimoPedido && <div className="mb-3"><Aviso tom="ok">{tx(ultimoPedido)}</Aviso></div>}
      {nova && <AtualizacaoAviso nova={nova} baixarSozinho={baixarAgora === nova.numero || (ajustes.autoAtualizar && (motor.plataforma !== "android" || instalarLiberado))} aoSemSuporte={() => void atualizar(nova)} />}
      {avisoAtualizacao && <div className="mb-3"><Aviso tom="ok">{avisoAtualizacao}</Aviso></div>}
      {alertaApps && <div className="mb-3"><Aviso>{alertaApps}</Aviso></div>}
      {arrumado.length > 0 && (
        <div className="mb-3"><Aviso tom="ok">{tx("O Vlop Clean organizou")}{" "}{arrumado.length}{" "}{tx("arquivo(s) sozinho.")}<button className="ml-2 underline" onClick={() => { void motor.desfazer(arrumado).then(() => setArrumado([])); }}>{t("Desfazer")}</button>
          <button className="ml-3 opacity-70 underline" onClick={() => setArrumado([])}>{t("Ok")}</button></Aviso></div>
      )}
      <main className="flex-1">{demo || liberado || aba === "conta" || aba === "ajustes" || aba === "cofre" ? telas[aba] : null}</main>
      </div>

      {saindo && <div role="status" className="fixed inset-x-0 bottom-24 z-50 mx-auto w-max max-w-[90%] rounded-full border border-white/10 bg-black/80 px-4 py-2 text-sm text-texto backdrop-blur">{t("Toque em voltar de novo para sair")}</div>}
      {/* menu no celular: a mesma barra entra como gaveta */}
      <div className={`fixed inset-0 z-40 sm:hidden ${menu ? "" : "pointer-events-none invisible"}`} aria-hidden={!menu}>
        <div onClick={() => setMenu(false)} className={`absolute inset-0 bg-black/60 transition-opacity ${menu ? "opacity-100" : "opacity-0"}`} />
        {menu && <BarraSuite {...doMenu} ir={ir2} aoFechar={() => setMenu(false)} className="barra-gaveta" />}
      </div>
    </div>
  );
}
