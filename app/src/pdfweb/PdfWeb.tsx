import { useEffect, useState } from "react";
import { FERRAMENTAS } from "../pdf/ferramentas";
import { FerramentasPdf } from "../pdf/GradeDeFerramentas";
import { LogoPdf } from "../pdf/LogoPdf";
import { saidaNavegador, podeCompartilharNoNavegador } from "../pdf/saida";
import { Botao } from "../ui";
import { SeletorDeIdioma, useIdioma, useT } from "../i18n";
import { Carrossel } from "./Carrossel";
import { SITE } from "./suite";
import { usePortao } from "./PortaoDeConta";
import type { Situacao } from "./contaPdf";
import type { SaidaPdf } from "../pdf/saida";

/** Já está aberto como app instalado (sem a barra do navegador)? */
const instalado = (): boolean => window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const ehApple = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

interface EventoInstalar extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }

const base = (): string => import.meta.env.BASE_URL;
/** Ferramenta pedida pelo endereço: /pdf/juntar, /pdf/dividir... */
function ferramentaDoEndereco(): string | null {
  const resto = location.pathname.slice(base().length).split("/").filter(Boolean)[0] ?? new URLSearchParams(location.search).get("ferramenta");
  return resto && FERRAMENTAS.some((f) => f.id === resto) ? resto : null;
}

/** PDFácil na web: a mesma grade de ferramentas do app, em tela cheia, instalável e sem enviar os arquivos para lugar nenhum. */
export function PdfWeb() {
  const tr = useT();
  const lang = useIdioma();
  const [instalar, setInstalar] = useState<EventoInstalar | null>(null);
  const [chave, setChave] = useState(0);
  const [ajuda, setAjuda] = useState(false);
  const [hoje, setHoje] = useState<Situacao | null>(null);
  const { liberar, janela } = usePortao(setHoje);
  // baixar e compartilhar passam pelo Vetorial ID (sem limite de downloads)
  const saida: SaidaPdf = {
    salvar: async (d, n, m) => ((await liberar()) ? saidaNavegador.salvar(d, n, m) : null),
    compartilhar: podeCompartilharNoNavegador() ? async (d, n, m) => { if (await liberar()) await saidaNavegador.compartilhar!(d, n, m); } : undefined
  };
  const jaInstalado = instalado();
  const inicial = ferramentaDoEndereco();
  useEffect(() => {
    const f = (e: Event) => { e.preventDefault(); setInstalar(e as EventoInstalar); };
    window.addEventListener("beforeinstallprompt", f);
    const volta = () => { window.dispatchEvent(new Event("vindexpdf-voltar")); };
    window.addEventListener("popstate", volta);
    return () => { window.removeEventListener("beforeinstallprompt", f); window.removeEventListener("popstate", volta); };
  }, []);
  // Título da aba no idioma escolhido, também ao trocar no seletor sem navegar.
  useEffect(() => {
    const f = FERRAMENTAS.find((x) => x.id === ferramentaDoEndereco());
    document.title = f ? `${tr(f.nome)}${tr(" grátis: PDFácil")}` : tr("PDFácil: juntar, dividir, comprimir e converter PDF, Word e Excel grátis");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);
  const mudou = (id: string | null) => {
    const destino = id ? `${base()}${id}` : base();
    if (location.pathname !== destino) history.pushState(null, "", destino);
    const f = FERRAMENTAS.find((x) => x.id === id);
    document.title = f ? `${tr(f.nome)}${tr(" grátis: PDFácil")}` : tr("PDFácil: juntar, dividir, comprimir e converter PDF, Word e Excel grátis");
  };
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 pb-10 pt-4">
      {/* pr-[54px]: reserva o canto do botão de tema fixo do main.tsx (44px + 10px da borda) */}
      <header className="mb-6 flex flex-wrap items-center gap-3 pr-[54px]">
        <a href={base()} onClick={(e) => { e.preventDefault(); mudou(null); setChave((k) => k + 1); }} className="flex items-center gap-3" aria-label={tr("PDFácil, início")}>
          <LogoPdf tam={44} /><span className="text-xl font-extrabold">PDFácil</span>
        </a>
        <span className="rounded-full border border-neon/40 bg-neon/10 px-3 py-1 text-xs text-neon">{tr("Grátis · Seus arquivos não saem do aparelho")}</span>
        {hoje && !hoje.ilimitado && hoje.restantes !== null && <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-suave" aria-live="polite">{tr(`Downloads de hoje: ${hoje.usados} de ${hoje.limite}`)}</span>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SeletorDeIdioma />
          {!jaInstalado && <Botao onClick={() => (instalar ? void instalar.prompt().then(() => setInstalar(null)) : setAjuda((a) => !a))}>{tr("Colocar na tela inicial")}</Botao>}
        </div>
        {ajuda && !jaInstalado && (
          <div className="basis-full rounded-2xl border border-neon/30 bg-neon/10 p-3 text-sm" role="status">
            {ehApple()
              ? <p><b>{tr("No iPhone ou iPad:")}</b> {tr("toque no botão de compartilhar do Safari (o quadrado com a seta) e escolha")} <b>{tr("Adicionar à Tela de Início")}</b>.</p>
              : <p><b>{tr("No celular Android:")}</b> {tr("abra o menu do navegador (os três pontinhos) e toque em")} <b>{tr("Instalar app")}</b> {tr("ou")} <b>{tr("Adicionar à tela inicial")}</b>.<br /><b>{tr("No computador:")}</b> {tr("no Chrome ou Edge, clique no ícone de instalar no canto direito da barra de endereço.")}</p>}
            <p className="mt-1 text-suave">{tr("Depois disso o PDFácil abre com um toque, como um aplicativo, e funciona até sem internet.")}</p>
          </div>
        )}
      </header>
      <main className="flex-1">
        <FerramentasPdf key={chave} comAbas saida={saida} inicial={inicial} aoMudar={mudou} cabeca={
          <div className="space-y-2">
            <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{tr("Todas as ferramentas de PDF, Word e Excel. Grátis.")}</h1>
            <p className="max-w-2xl text-base text-suave">{tr("Junte, divida, comprima, converta, proteja e edite. Tudo é feito no seu próprio aparelho: nenhum arquivo é enviado para a internet.")}</p>
          </div>
        } depois={<Sobre />} />
      </main>
      <footer className="mt-10 border-t border-white/10 pt-4 text-xs text-suave">
        <p>{tr("PDFácil é da")} <a className="text-neon underline" href={SITE + "/"}>Vetorial Tech</a>{tr(". Quem usa o Vlop Clean no celular ou no Windows já tem estas ferramentas dentro do app.")}</p>
      </footer>
      {janela}
    </div>
  );
}

/** Embaixo das ferramentas: o que o PDFácil é e a vitrine da suíte Vetorial Tech. Só aparece na tela inicial. */
function Sobre() {
  const tr = useT();
  const ponto = [
    ["Grátis com o Vetorial ID", "Use e baixe à vontade, sem limite. Para baixar, entre com o Vetorial ID (grátis, leva um minuto)."],
    ["Seus arquivos ficam com você", "A conversão acontece no seu celular ou computador. Nada é enviado para um servidor, por isso serve até para documentos pessoais."],
    ["Do jeito que você usa", "Veja as páginas, escolha as que quer, converta entre PDF, Word e Excel e salve ou compartilhe na hora."],
    ["Vira um aplicativo", "Coloque na tela inicial do celular ou do computador e abra com um toque, até sem internet."]
  ];
  return (
    <>
      <section aria-labelledby="sobre-titulo" className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
        <h2 id="sobre-titulo" className="text-2xl font-extrabold">{tr("O que é o PDFácil")}</h2>
        <p className="mt-2 max-w-3xl text-suave">{tr("Uma caixa de ferramentas completa para documentos: juntar, dividir, assinar, preencher formulários, comparar versões, comprimir, girar, numerar, proteger com senha, e converter entre PDF, Word, Excel e imagens. Feita pela Vetorial Tech e sempre gratuita.")}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ponto.map(([titulo, descricao]) => <div key={titulo} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><h3 className="font-bold">{tr(titulo)}</h3><p className="mt-1 text-sm text-suave">{tr(descricao)}</p></div>)}
        </div>
      </section>
      <section aria-labelledby="app-titulo" className="rounded-3xl border border-neon/30 bg-neon/10 p-5 sm:p-7" data-testid="convite-do-app">
        <h2 id="app-titulo" className="text-2xl font-extrabold">{tr("Gostou? No app do Vlop Clean tem mais")}</h2>
        <p className="mt-2 max-w-3xl text-suave">{tr("Todas estas ferramentas já vêm dentro do Vlop Clean para Android e Windows, e lá você ainda tem o scanner de papéis (tira foto e vira PDF, com texto pesquisável), o leitor de PDF, Word e Excel com anotações, o limpador do aparelho e o cofre de senhas.")}</p>
        <a className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-neon/90 px-5 text-sm font-semibold text-fundo hover:bg-neon" href={`${SITE}/vindex.html`}>{tr("Conhecer o Vlop Clean")}</a>
      </section>
      <section aria-labelledby="suite-titulo" className="space-y-3">
        <div>
          <h2 id="suite-titulo" className="text-2xl font-extrabold">{tr("Conheça a suíte Vetorial Tech")}</h2>
          <p className="mt-1 max-w-3xl text-suave">{tr("O PDFácil é só o começo. Experimente os outros apps: o 15 Browser e o Vyntenial também são grátis.")}</p>
        </div>
        <Carrossel />
      </section>
    </>
  );
}
