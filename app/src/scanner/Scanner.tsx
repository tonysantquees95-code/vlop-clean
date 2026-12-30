import { useEffect, useRef, useState } from "react";
import { PreviaDaPagina, VerPdf } from "./Previas";
import { Icone } from "../icones";
import { Aviso, Botao, Cartao, Interruptor } from "../ui";
import { imagensParaPdf } from "../pdf/editar.ts";
import type { SaidaPdf } from "../pdf/saida";
import { apagar, guardar, lerPdf, lerRecentes, lerTextosGuardados } from "./armazem.ts";
import { desenhar, detectarPapel, jpeg } from "./canvas.ts";
import { EditorDeCantos } from "./EditorDeCantos";
import { IDIOMAS, contarPalavras, juntarPaginas, nomeDoTxt, nomeSugerido, type Idioma } from "./ocr.ts";
import { CARTAO, FILTROS, MODOS, caberNoCartao, girarMais, nomeDoArquivo, nomeDoCartao, nomePadrao, predefinicao, LADO_MAXIMO, type Cantos, type Filtro, type ModoDoScanner } from "./imagem.ts";
import { buscar, rotuloDaData, rotuloDePaginas, type Recente } from "./recentes.ts";
import { useT, t as tx, tf } from "../i18n";

interface Pagina { id: string; origem: Blob; giro: number; previa: string; cantos?: Cantos; achou?: boolean }
const novoId = (): string => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const tamanho = (n: number): string => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const temCamera = (): boolean => /Android|iPhone|iPad/i.test(navigator.userAgent) || (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches);

/** Opções lado a lado: a escolhida fica preenchida, com borda forte e visto; as outras ficam separadas. */
function Opcoes<T extends string>({ valor, opcoes, aoMudar, rotulo }: { valor: T; opcoes: { id: T; nome: string }[]; aoMudar: (v: T) => void; rotulo: string }) {
  const t = useT();
  return (
    <div role="group" aria-label={t(rotulo)} className="flex flex-wrap gap-3">
      {opcoes.map((o) => {
        const sel = valor === o.id;
        return (
          <button key={o.id} type="button" aria-pressed={sel} onClick={() => aoMudar(o.id)}
            className={`flex min-h-11 items-center gap-2 rounded-[var(--raio-botao,0.75rem)] border-2 px-4 text-sm transition ${sel ? "border-neon bg-neon/25 font-bold text-white" : "border-white/20 bg-white/[0.04] text-texto hover:bg-white/10"}`}>
            {sel && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="text-neon"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
            {t(o.nome)}
          </button>
        );
      })}
    </div>
  );
}

/** Aviso de que algo está rodando: mostra há quantos segundos e, se der, o botão Cancelar (nada fica parado sem a pessoa saber). */
function EmAndamento({ texto, aoCancelar }: { texto: string; aoCancelar?: () => void }) {
  const t = useT();
  const [s, setS] = useState(0);
  useEffect(() => { const t = setInterval(() => setS((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  return (
    <Aviso>
      <div className="flex items-center justify-between gap-3"><span>{t(texto)} · {s} s</span>
        {aoCancelar && <button type="button" onClick={aoCancelar} className="min-h-10 shrink-0 rounded-xl border border-white/30 px-3 text-xs font-bold">{t("Cancelar")}</button>}</div>
    </Aviso>
  );
}

const CAMPO = "min-h-11 w-full rounded-xl border border-borda bg-fundo px-3 text-base text-texto outline-none focus:border-neon";

/** Vlop Clean Scanner: fotografe ou importe páginas, escolha o visual e gere um PDF. Tudo no aparelho. */
export function Scanner({ saida }: { saida: SaidaPdf }) {
  const t = useT();
  const [paginas, setPaginas] = useState<Pagina[]>([]);
  const [filtro, setFiltro] = useState<Filtro>("documento");
  const [modo, setModo] = useState<ModoDoScanner>("paginas");
  const [idioma, setIdioma] = useState<Idioma>("por");
  const [nomeMexido, setNomeMexido] = useState(false);
  const [busca, setBusca] = useState("");
  const [textosGuardados, setTextosGuardados] = useState<Record<string, string>>({});
  const [recortar, setRecortar] = useState(true);
  const [pesquisavel, setPesquisavel] = useState(false);
  const [formato, setFormato] = useState<"a4" | "imagem">("a4");
  const [nome, setNome] = useState(() => nomePadrao(new Date()));
  const nomeDoModo = (m: ModoDoScanner): string => (m === "cartao" ? nomeDoCartao(new Date()) : nomePadrao(new Date(), predefinicao(m).prefixo));
  const [ocupado, setOcupado] = useState("");
  const [erro, setErro] = useState("");
  const [pronto, setPronto] = useState<{ nome: string; dados: Uint8Array } | null>(null);
  const [recentes, setRecentes] = useState<Recente[]>(() => lerRecentes());
  const [apagando, setApagando] = useState("");
  const [editando, setEditando] = useState("");
  const [lendo, setLendo] = useState("");
  const [texto, setTexto] = useState<{ valor: string; nome: string } | null>(null);
  const [aviso, setAviso] = useState("");
  const [vendo, setVendo] = useState("");
  const [verPdf, setVerPdf] = useState<{ nome: string; dados: Uint8Array } | null>(null);
  const [podeCancelar, setPodeCancelar] = useState(false);
  const cancelar = useRef<AbortController | null>(null);
  const foto = useRef<HTMLInputElement>(null);
  const importar = useRef<HTMLInputElement>(null);
  const versao = useRef(0);

  // o texto lido dos PDFs guardados (para a busca nos Recentes)
  useEffect(() => { void lerTextosGuardados().then(setTextosGuardados).catch(() => undefined); }, [recentes]);

  // a prévia de cada página acompanha o filtro e o giro (a versão evita que uma resposta antiga sobrescreva a nova)
  useEffect(() => {
    const v = ++versao.current;
    let vivo = true;
    (async () => {
      for (const p of paginas) {
        if (!vivo || v !== versao.current) return;
        const c = await desenhar(p.origem, filtro, p.giro, 520, recortar, p.cantos).catch(() => null);
        if (!c || !vivo || v !== versao.current) continue;
        const url = c.toDataURL("image/jpeg", 0.7);
        setPaginas((atual) => atual.map((x) => (x.id === p.id && (x.previa !== url) ? { ...x, previa: url } : x)));
      }
    })();
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtro, recortar, paginas.map((p) => `${p.id}:${p.giro}:${p.cantos ? p.cantos.flat().join(",") : ""}`).join("|")]);

  function adicionar(arquivos: FileList | null) {
    setErro(""); setPronto(null);
    const novas = [...(arquivos ?? [])].filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|bmp|avif|gif)$/i.test(f.name));
    if (arquivos?.length && !novas.length) setErro(tx("Escolha fotos ou imagens (JPG, PNG, WebP)."));
    if (!novas.length) return;
    const criadas = novas.map((f) => ({ id: novoId(), origem: f as Blob, giro: 0, previa: "" }));
    setPaginas((a) => [...a, ...criadas].slice(0, modo === "cartao" ? 2 : 60));
    // acha o papel em cada foto e guarda se achou (se não achar, a tela avisa e oferece ajustar os cantos)
    for (const c of criadas) void detectarPapel(c.origem).then((r) => setPaginas((a) => a.map((x) => (x.id === c.id ? { ...x, achou: !!r } : x)))).catch(() => undefined);
  }
  const mover = (i: number, d: -1 | 1) => setPaginas((a) => { const b = [...a], j = i + d; if (j < 0 || j >= b.length) return a; [b[i], b[j]] = [b[j], b[i]]; return b; });

  async function gerar() {
    setErro(""); setOcupado(tx("Montando o PDF…"));
    let semTexto = "", textoLido = "";
    const ctl = new AbortController();
    cancelar.current = ctl;
    try {
      const imgs = [];
      if (modo === "cartao") {
        // frente em cima e verso embaixo, no tamanho real do cartão, numa folha A4 (pronta para imprimir e tirar cópia)
        const folha = document.createElement("canvas");
        folha.width = CARTAO.paginaW; folha.height = CARTAO.paginaH;
        const f = folha.getContext("2d")!;
        f.fillStyle = "#fff"; f.fillRect(0, 0, folha.width, folha.height);
        const x0 = Math.round((CARTAO.paginaW - CARTAO.w) / 2);
        for (let i = 0; i < paginas.length; i++) {
          const c = await desenhar(paginas[i].origem, filtro, paginas[i].giro, 1400, recortar, paginas[i].cantos);
          const q = caberNoCartao(c.width, c.height), y0 = 330 + i * (CARTAO.h + 150);
          f.drawImage(c, x0 + q.x, y0 + q.y, q.w, q.h);
          f.strokeStyle = "#bbb"; f.lineWidth = 2; f.strokeRect(x0 + q.x, y0 + q.y, q.w, q.h);
        }
        imgs.push({ dados: await jpeg(folha, 0.9), tipo: "jpg" as const });
      } else {
        // uma página por vez (só uma imagem grande na memória); com "PDF pesquisável" o leitor de texto lê cada página e a posição das palavras vai junto
        const montar = async (i: number): Promise<HTMLCanvasElement> => desenhar(paginas[i].origem, filtro, paginas[i].giro, LADO_MAXIMO, recortar, paginas[i].cantos);
        let ok = false;
        if (pesquisavel) {
          try {
            const guardadas: { dados: Uint8Array; w: number; h: number }[] = [];
            const { lerComPosicao } = await import("./ocrNavegador.ts");
            setPodeCancelar(true);
            const lidos = await lerComPosicao(paginas.length, async (i) => { const c = await montar(i); guardadas[i] = { dados: await jpeg(c), w: c.width, h: c.height }; return c; },
              (a) => setOcupado(a.etapa === "Lendo" ? tf`Lendo a página ${a.pagina} de ${a.total}… ${Math.round(a.progresso * 100)}%` : tf`${t(a.etapa)}… (página ${a.pagina} de ${a.total})`), true, ctl.signal, idioma);
            guardadas.forEach((g, i) => imgs.push({ dados: g.dados, tipo: "jpg" as const, palavras: lidos[i]?.palavras, largura: g.w, altura: g.h }));
            textoLido = lidos.map((l) => l.texto).join("\n");
            ok = true;
          } catch (e) { semTexto = e instanceof Error && e.message ? e.message : tx("erro desconhecido"); imgs.length = 0; }
        }
        if (!ok) { setOcupado(tx("Montando o PDF…")); for (let i = 0; i < paginas.length; i++) imgs.push({ dados: await jpeg(await montar(i)), tipo: "jpg" as const }); }
      }
      const dados = await imagensParaPdf(imgs, { pagina: modo === "cartao" ? "a4" : formato, margem: 0 });
      // sem a pessoa ter mexido no nome, o título lido no papel vira o nome do arquivo
      const sugerido = !nomeMexido && modo !== "cartao" && textoLido ? nomeSugerido(textoLido, new Date(), predefinicao(modo).prefixo === "Digitalização" ? "" : predefinicao(modo).prefixo) : "";
      const arquivo = nomeDoArquivo(sugerido || nome);
      const mini = (await desenhar(paginas[0].origem, filtro, paginas[0].giro, 160, recortar, paginas[0].cantos)).toDataURL("image/jpeg", 0.6);
      const lista = await guardar({ id: novoId(), nome: arquivo, paginas: imgs.length, criado: Date.now(), bytes: dados.length, miniatura: mini }, dados, textoLido);
      setRecentes(lista); setPronto({ nome: arquivo, dados }); if (semTexto) setErro(tf`O PDF saiu, mas sem o texto pesquisável (${semTexto}).`); setPaginas([]); setNome(nomeDoModo(modo)); setNomeMexido(false);
    } catch (e) { setErro(e instanceof Error ? e.message : tx("Não consegui montar o PDF.")); } finally { setOcupado(""); setPodeCancelar(false); cancelar.current = null; }
  }
  async function salvar(dados: Uint8Array, arquivo: string, mime = "application/pdf") {
    setErro(""); setAviso("");
    try { const onde = await saida.salvar(dados, arquivo, mime); if (onde) setAviso(tf`Salvo: ${onde}`); } catch (e) { setErro(e instanceof Error ? e.message : tx("Não consegui salvar.")); }
  }
  async function compartilhar(dados: Uint8Array, arquivo: string, mime = "application/pdf") {
    setErro(""); setAviso("");
    try { await saida.compartilhar?.(dados, arquivo, mime); } catch (e) { setErro(e instanceof Error ? e.message : tx("Não consegui compartilhar.")); }
  }
  async function abrirRecente(r: Recente) {
    setErro("");
    const dados = await lerPdf(r.id).catch(() => null);
    if (!dados) { setErro(tx("Esse arquivo não está mais guardado no aparelho.")); return; }
    setVerPdf({ nome: r.nome, dados });
  }
  async function dosRecentes(r: Recente, acao: "salvar" | "compartilhar") {
    const dados = await lerPdf(r.id).catch(() => null);
    if (!dados) { setErro(tx("Esse arquivo não está mais guardado no aparelho.")); return; }
    await (acao === "salvar" ? salvar(dados, r.nome) : compartilhar(dados, r.nome));
  }

  /** Extrair texto: lê as páginas com o leitor de texto que vem dentro do app (nada sai do aparelho). */
  async function extrairTexto() {
    setErro(""); setAviso(""); setTexto(null); setLendo(tx("Preparando as páginas…"));
    const ctl = new AbortController();
    cancelar.current = ctl; setPodeCancelar(true);
    try {
      const imagens = [];
      for (const p of paginas) imagens.push(await desenhar(p.origem, "cinza", p.giro, 1800, recortar, p.cantos));
      const { lerTextos } = await import("./ocrNavegador.ts");
      const lidos = await lerTextos(imagens, (a) => setLendo(a.etapa === "Lendo" ? tf`Lendo a página ${a.pagina} de ${a.total}… ${Math.round(a.progresso * 100)}%` : `${a.etapa}…`), ctl.signal, idioma);
      const valor = juntarPaginas(lidos);
      if (!valor.trim()) setErro(tx("Não consegui ler texto nestas páginas. Tente uma foto mais nítida e bem iluminada."));
      else setTexto({ valor, nome: nomeDoTxt(nome) });
    } catch (e) { setErro(e instanceof Error && e.message === "cancelado" ? tx("Leitura cancelada.") : e instanceof Error && e.message ? tf`Não consegui extrair o texto: ${e.message}` : tx("Não consegui extrair o texto.")); } finally { setLendo(""); setPodeCancelar(false); cancelar.current = null; }
  }
  async function copiarTexto() {
    if (!texto) return;
    try { await navigator.clipboard.writeText(texto.valor); setAviso(tx("Texto copiado.")); } catch { setErro(tx("Não consegui copiar. Segure no texto e escolha copiar.")); }
  }

  const agora = Date.now();
  const resultados = buscar(recentes, textosGuardados, busca);
  const comPaginas = paginas.length > 0;
  return (
    <div className="space-y-4">
      <Cartao>
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-neon/15 text-neon"><Icone nome="camera" tam={24} /></span>
          <div><h2 className="text-lg font-extrabold">Vlop Clean Scanner</h2><p className="text-sm text-suave">{t("Fotografe um papel e receba um PDF limpo. Nada sai do seu aparelho.")}</p></div>
        </div>
        <div className="mt-4"><Opcoes valor={modo} opcoes={MODOS} rotulo={tx("O que escanear")} aoMudar={(m) => { const p = predefinicao(m); setModo(m); setPronto(null); setPaginas((a) => (m === "cartao" ? a.slice(0, 2) : a)); setFiltro(p.filtro); setRecortar(p.recortar); setFormato(p.formato); setPesquisavel(p.pesquisavel); setNome(nomeDoModo(m)); setNomeMexido(false); }} />
          {modo === "cartao" && <p className="mt-2 text-xs text-suave">{t("Fotografe a frente e depois o verso (2 fotos). As duas saem numa folha A4, no tamanho real do cartão, prontas para imprimir.")}</p>}
          {predefinicao(modo).dica && <p className="mt-2 text-xs text-suave">{t(predefinicao(modo).dica)}</p>}</div>
        <input ref={foto} type="file" accept="image/*" capture="environment" hidden aria-label={t("Câmera")} onChange={(e) => { adicionar(e.target.files); e.target.value = ""; }} />
        <input ref={importar} type="file" accept="image/*" multiple hidden aria-label={t("Escolher imagens")} onChange={(e) => { adicionar(e.target.files); e.target.value = ""; }} />
        <div className="mt-4 flex flex-wrap gap-3">
          {temCamera() && <Botao variante="primario" onClick={() => foto.current?.click()}><Icone nome="camera" tam={18} />{t(modo === "cartao" ? (paginas.length === 0 ? "Tirar foto da frente" : paginas.length === 1 ? "Tirar foto do verso" : "Tirar outra foto") : comPaginas ? "Tirar outra foto" : "Tirar foto")}</Botao>}
          <Botao variante={temCamera() ? "suave" : "primario"} onClick={() => importar.current?.click()}><Icone nome="imagens" tam={18} />{t("Importar imagens")}</Botao>
        </div>
        {erro && <div className="mt-3"><Aviso tom="erro">{erro}</Aviso></div>}
        {ocupado && <div className="mt-3"><EmAndamento texto={ocupado} aoCancelar={podeCancelar ? () => cancelar.current?.abort() : undefined} /></div>}
      </Cartao>

      {comPaginas && (
        <Cartao titulo={t(modo === "cartao" ? `Cartão ID · ${paginas.length} de 2 fotos` : `${rotuloDePaginas(paginas.length)} para o PDF`)} acao={<Botao className="min-h-9 px-3" onClick={() => setPaginas([])}>{t("Recomeçar")}</Botao>}>
          <div className="space-y-5">
            <ul aria-label={t("Páginas")} className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {paginas.map((p, i) => (
                <li key={p.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-2">
                  <button type="button" aria-label={t(`Abrir a página ${i + 1} em tamanho maior`)} onClick={() => setVendo(p.id)} className="relative grid aspect-[3/4] w-full place-items-center overflow-hidden rounded-xl bg-black/30">
                    {p.previa ? <img src={p.previa} alt={t(`Página ${i + 1}`)} className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-suave">{t("Preparando…")}</span>}
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-2 py-0.5 text-xs font-bold">{modo === "cartao" ? t(i === 0 ? "Frente" : "Verso") : i + 1}</span>
                    <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px]">{t("Toque para ver")}</span>
                  </button>
                  {recortar && !p.cantos && p.achou === false && <p role="status" className="mt-1.5 text-xs text-aviso">{t("Não achei as bordas do papel. Toque em Cantos e ajuste.")}</p>}
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    <button type="button" aria-label={t(`Mover a página ${i + 1} para trás`)} disabled={i === 0} onClick={() => mover(i, -1)} className="grid min-h-11 place-items-center rounded-xl border border-borda text-lg disabled:opacity-30">‹</button>
                    <button type="button" aria-label={t(`Mover a página ${i + 1} para frente`)} disabled={i === paginas.length - 1} onClick={() => mover(i, 1)} className="grid min-h-11 place-items-center rounded-xl border border-borda text-lg disabled:opacity-30">›</button>
                    <button type="button" aria-label={t(`Girar a página ${i + 1}`)} onClick={() => setPaginas((a) => a.map((x) => (x.id === p.id ? { ...x, giro: girarMais(x.giro) } : x)))} className="grid min-h-11 place-items-center rounded-xl border border-borda"><Icone nome="pdf_girar" tam={20} /></button>
                  </div>
                  <div className="mt-1.5 grid grid-cols-[1fr_auto] gap-1.5">
                    <button type="button" aria-label={t(`Ajustar os cantos da página ${i + 1}`)} onClick={() => setEditando(p.id)} className="min-h-11 rounded-xl border border-borda px-2 text-sm font-medium">{t(p.cantos ? "Cantos ✓" : "Cantos")}</button>
                    <button type="button" aria-label={t(`Apagar a página ${i + 1}`)} onClick={() => setPaginas((a) => a.filter((x) => x.id !== p.id))} className="grid min-h-11 w-11 place-items-center rounded-xl border border-erro/40 text-erro"><Icone nome="lixo" tam={20} /></button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex min-h-11 items-center justify-between gap-3"><span className="text-sm font-medium">{t("Recortar as bordas do papel")}</span><Interruptor ligado={recortar} aoMudar={setRecortar} rotulo={t("Recortar as bordas do papel")} /></div>
            <div><span className="mb-2 block text-sm font-medium">{t("Visual das páginas")}</span><Opcoes valor={filtro} opcoes={FILTROS} aoMudar={setFiltro} rotulo={tx("Visual das páginas")} /><p className="mt-2 text-xs text-suave">{t(FILTROS.find((f) => f.id === filtro)?.texto ?? "")}</p></div>
            {modo !== "cartao" && <div><span className="mb-2 block text-sm font-medium">{t("Tamanho da página do PDF")}</span><Opcoes valor={formato} opcoes={[{ id: "a4", nome: "A4" }, { id: "imagem", nome: tx("Do tamanho da foto") }]} aoMudar={setFormato} rotulo={tx("Tamanho da página do PDF")} /></div>}
            <label className="block"><span className="mb-1.5 block text-sm font-medium">{t("Nome do arquivo")}</span><input className={CAMPO} value={nome} onChange={(e) => { setNome(e.target.value); setNomeMexido(true); }} autoComplete="off" />{pesquisavel && modo !== "cartao" && !nomeMexido && <span className="mt-1 block text-xs text-suave">{t("Com o texto pesquisável ligado, o nome sai do título lido no papel (se você não mudar aqui).")}</span>}</label>
            {modo !== "cartao" && <div><span className="mb-2 block text-sm font-medium">{t("Idioma do texto no papel")}</span><Opcoes valor={idioma} opcoes={IDIOMAS} aoMudar={setIdioma} rotulo={tx("Idioma do texto no papel")} /><p className="mt-2 text-xs text-suave">{t("Vale para o PDF pesquisável e para Extrair texto. Tudo é lido no aparelho.")}</p></div>}
            {modo !== "cartao" && <div className="flex min-h-11 items-center justify-between gap-3"><span className="text-sm font-medium">{t("PDF pesquisável")} <span className="block text-xs font-normal text-suave">{t("Dá para buscar palavras no PDF. Leva alguns segundos a mais.")}</span></span><Interruptor ligado={pesquisavel} aoMudar={setPesquisavel} rotulo={t("PDF pesquisável")} /></div>}
            <Botao className="w-full" disabled={!!ocupado || !!lendo} onClick={() => void extrairTexto()}>{t("Extrair texto das páginas")}</Botao>
            {lendo && <EmAndamento texto={lendo} aoCancelar={podeCancelar ? () => cancelar.current?.abort() : undefined} />}
            <Botao variante="primario" className="w-full" disabled={!!ocupado || !!lendo} onClick={() => void gerar()}>{t(modo === "cartao" ? "Gerar PDF do cartão" : `Gerar PDF · ${rotuloDePaginas(paginas.length)}`)}</Botao>
          </div>
        </Cartao>
      )}

      {pronto && (
        <Cartao>
          <h3 className="text-base font-bold">{t("Pronto")}</h3>
          <p className="mt-1 text-sm text-suave">{pronto.nome} · {tamanho(pronto.dados.length)}. {t("Também ficou guardado em Recentes.")}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Botao onClick={() => setVerPdf({ nome: pronto.nome, dados: pronto.dados })}><Icone nome="documentos" tam={18} />{t("Ver o PDF")}</Botao>
            <Botao variante="primario" onClick={() => void salvar(pronto.dados, pronto.nome)}><Icone nome="salvar" tam={18} />{t("Salvar")}</Botao>
            {saida.compartilhar && <Botao onClick={() => void compartilhar(pronto.dados, pronto.nome)}><Icone nome="compartilhar" tam={18} />{t("Compartilhar")}</Botao>}
            <Botao onClick={() => setPronto(null)}>{t("Nova digitalização")}</Botao>
          </div>
        </Cartao>
      )}
      {texto && (
        <Cartao titulo={t(`Texto extraído · ${contarPalavras(texto.valor)} palavras`)} acao={<Botao className="min-h-9 px-3" onClick={() => setTexto(null)}>{t("Fechar")}</Botao>}>
          <textarea aria-label={t("Texto extraído")} className={`${CAMPO} min-h-56 py-2 leading-relaxed`} value={texto.valor} onChange={(e) => setTexto({ ...texto, valor: e.target.value })} />
          <p className="mt-2 text-xs text-suave">{t("Confira antes de usar: o leitor pode errar letras em fotos tortas ou com pouca luz. Você pode corrigir aqui mesmo.")}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Botao variante="primario" onClick={() => void copiarTexto()}>{t("Copiar")}</Botao>
            <Botao onClick={() => void salvar(new TextEncoder().encode(texto.valor), texto.nome, "text/plain")}><Icone nome="salvar" tam={18} />{t("Salvar .txt")}</Botao>
            {saida.compartilhar && <Botao onClick={() => void compartilhar(new TextEncoder().encode(texto.valor), texto.nome, "text/plain")}><Icone nome="compartilhar" tam={18} />{t("Compartilhar")}</Botao>}
          </div>
        </Cartao>
      )}
      {aviso && <Aviso tom="ok">{aviso}</Aviso>}

      {editando && paginas.find((p) => p.id === editando) && (
        <EditorDeCantos origem={paginas.find((p) => p.id === editando)!.origem} inicial={paginas.find((p) => p.id === editando)!.cantos ?? null}
          aoCancelar={() => setEditando("")} aoAplicar={(c) => { setPaginas((a) => a.map((x) => (x.id === editando ? { ...x, cantos: c } : x))); setEditando(""); }} />
      )}
      {vendo && paginas.find((p) => p.id === vendo) && (() => {
        const i = paginas.findIndex((p) => p.id === vendo), p = paginas[i];
        return <PreviaDaPagina titulo={modo === "cartao" ? t(i === 0 ? "Frente" : "Verso") : t(`Página ${i + 1} de ${paginas.length}`)} origem={p.origem} filtro={filtro} giro={p.giro} recortar={recortar} cantos={p.cantos} aoFechar={() => setVendo("")} />;
      })()}
      {verPdf && (
        <VerPdf titulo={verPdf.nome} dados={verPdf.dados} aoFechar={() => setVerPdf(null)} rodape={<>
          <Botao variante="primario" onClick={() => void salvar(verPdf.dados, verPdf.nome)}><Icone nome="salvar" tam={18} />{t("Salvar")}</Botao>
          {saida.compartilhar && <Botao onClick={() => void compartilhar(verPdf.dados, verPdf.nome)}><Icone nome="compartilhar" tam={18} />{t("Compartilhar")}</Botao>}
        </>} />
      )}
      <Cartao titulo={t("Recentes")}>
        {recentes.length > 0 && <label className="mb-3 block"><span className="sr-only">{t("Buscar nos recentes")}</span><input type="search" className={CAMPO} placeholder={t("Buscar pelo nome ou pelo texto do papel")} value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" /></label>}
        {recentes.length === 0 ? <p className="text-sm text-suave">{t("Os PDFs que você digitalizar aparecem aqui, guardados só neste aparelho.")}</p> : resultados.length === 0 ? <p role="status" className="text-sm text-suave">{tf`Nada achado para “${busca.trim()}”. A busca pelo texto só vale para PDFs feitos com o PDF pesquisável ligado.`}</p> : (
          <ul aria-label={t("Digitalizações recentes")} className="space-y-3">
            {resultados.map(({ recente: r, trecho }) => (
              <li key={r.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                <button type="button" aria-label={t(`Abrir ${r.nome}`)} onClick={() => void abrirRecente(r)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left">
                  <span className="grid h-16 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-black/30">{r.miniatura ? <img src={r.miniatura} alt="" className="h-full w-full object-cover" /> : <Icone nome="documentos" tam={22} />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{r.nome}</span>
                    <span className="block text-xs text-suave">{t(rotuloDePaginas(r.paginas))} · {t(rotuloDaData(r.criado, agora))} · {tamanho(r.bytes)}</span>
                    {trecho && <span className="block truncate text-xs text-texto">{trecho}</span>}
                    <span className="block text-xs text-neon">{t("Toque para ver")}</span>
                  </span>
                </button>
                <div className="flex shrink-0 gap-1.5">
                  {saida.compartilhar && <button type="button" aria-label={t(`Compartilhar ${r.nome}`)} onClick={() => void dosRecentes(r, "compartilhar")} className="grid size-11 place-items-center rounded-xl border border-borda"><Icone nome="compartilhar" tam={19} /></button>}
                  <button type="button" aria-label={t(`Salvar ${r.nome}`)} onClick={() => void dosRecentes(r, "salvar")} className="grid size-11 place-items-center rounded-xl border border-borda"><Icone nome="salvar" tam={19} /></button>
                  {apagando === r.id
                    ? <button type="button" onClick={() => { setApagando(""); void apagar(r.id).then(setRecentes); }} className="min-h-11 rounded-xl border border-erro bg-erro/15 px-3 text-xs font-bold text-erro">{t("Apagar mesmo?")}</button>
                    : <button type="button" aria-label={t(`Apagar ${r.nome}`)} onClick={() => setApagando(r.id)} className="grid size-11 place-items-center rounded-xl border border-erro/40 text-erro"><Icone nome="lixo" tam={19} /></button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </div>
  );
}
