import { useCallback, useEffect, useMemo, useState } from "react";
import { useMotor } from "../estado";
import { bytes, ehCompactado, nomeDoArquivo, pastaDoArquivo } from "../formato";
import { useAjustes } from "../usarAjustes";
import { PainelCompactado, PainelCompactar } from "./Compactados";
import type { Armazenamento, DocumentoAberto, ItemDePasta, Movimento, PastaConhecida } from "../ponte";
import { ehImagem, leitorAbre } from "../leitor/formatos";
import { Miniatura } from "../leitor/Miniatura";
import { Aviso, Botao, Cartao } from "../ui";
import { useT, t as tx, tf, formatoLocal, tExato } from "../i18n";
import { Icone, type NomeIcone } from "../icones";
import { registrarVoltar } from "../voltar";

const TIPO_ICONE = (c: string): NomeIcone => (["pasta", "imagens", "videos", "audios", "documentos", "planilhas", "apresentacoes", "compactados", "instaladores", "codigo"].includes(c) ? (c as NomeIcone) : "outros");
const COLECOES: { id: string; rotulo: string; icone: NomeIcone }[] = [
  { id: "recentes", rotulo: "Recentes", icone: "recentes" },
  { id: "imagens", rotulo: "Fotos", icone: "imagens" },
  { id: "audios", rotulo: "Música", icone: "audios" },
  { id: "videos", rotulo: "Vídeos", icone: "videos" },
  { id: "documentos", rotulo: "Documentos", icone: "documentos" },
  { id: "instaladores", rotulo: "Aplicativos e instaladores", icone: "instaladores" },
  { id: "compactados", rotulo: "Compactados", icone: "compactados" },
  { id: "quarentena", rotulo: "Quarentena (lixeira do Vlop Clean)", icone: "arquivos" }
];
const QUARENTENA = "Vindex-Quarentena";
type Vista = { tipo: "inicio" } | { tipo: "pasta"; caminho: string } | { tipo: "colecao"; id: string; rotulo: string } | { tipo: "busca"; caminho: string; texto: string };

const quando = (s: number) => (s ? new Date(s * 1000).toLocaleDateString(formatoLocal(), { day: "2-digit", month: "short", year: "numeric" }) : "");
const nomeDe = (c: string) => nomeDoArquivo(c.replace(/[\\/]+$/, "")) || c;

/** Gerenciador de arquivos: armazenamentos, favoritos, coleções (recentes, fotos, música…), pastas e busca. */
export function Explorar({ abrirEm = null, abrirColecao = null, aoAbrirDocumento }: { abrirEm?: string | null; abrirColecao?: string | null; aoAbrirDocumento?: (d: DocumentoAberto) => void }) {
  const motor = useMotor();
  const t = useT();
  const [vista, setVista] = useState<Vista>({ tipo: "inicio" });
  useEffect(() => { if (abrirEm) { setBusca(""); setVista({ tipo: "pasta", caminho: abrirEm }); } }, [abrirEm]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // atalho do Painel: vai direto para Recentes, Fotos, Documentos…
    const c = abrirColecao ? COLECOES.find((x) => x.id === abrirColecao) : null;
    if (c) { setBusca(""); setVista({ tipo: "colecao", id: c.id, rotulo: c.rotulo }); }
  }, [abrirColecao]); // eslint-disable-line react-hooks/exhaustive-deps
  const [armaz, setArmaz] = useState<Armazenamento[]>([]);
  const [favoritos, setFavoritos] = useState<PastaConhecida[]>([]);
  const [itens, setItens] = useState<ItemDePasta[]>([]);
  const [pai, setPai] = useState<string | null>(null);
  const [truncado, setTruncado] = useState(false);
  const [ocultos, setOcultos] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [ajustes] = useAjustes();
  const [painel, setPainel] = useState<{ tipo: "abrir"; caminho: string; direto: boolean } | { tipo: "compactar"; caminhos: string[] } | null>(null);
  const [desfazer, setDesfazer] = useState<Movimento[]>([]);
  const [busca, setBusca] = useState("");
  const [nova, setNova] = useState<string | null>(null);
  const [renomeando, setRenomeando] = useState<{ caminho: string; nome: string } | null>(null);

  const raizesDeBusca = useMemo(() => (motor.plataforma === "android" ? armaz.map((a) => a.caminho) : favoritos.map((f) => f.caminho)), [motor.plataforma, armaz, favoritos]);

  useEffect(() => {
    void motor.armazenamentos().then(setArmaz).catch((e) => setErro(texto(e)));
    void motor.pastasConhecidas().then(setFavoritos).catch(() => undefined);
  }, [motor]);

  const carregar = useCallback(async (v: Vista) => {
    setCarregando(true); setErro(""); setMarcados(new Set());
    try {
      if (v.tipo === "pasta") {
        const l = await motor.listarPasta(v.caminho, ocultos);
        setItens(l.itens); setPai(l.pai); setTruncado(l.truncado);
      } else if (v.tipo === "colecao") {
        setPai(null); setTruncado(false);
        setItens(v.id === "recentes" ? await motor.recentes(raizesDeBusca, 80) : v.id === "quarentena" ? await motor.quarentenas(raizesDeBusca) : await motor.colecao(raizesDeBusca, v.id, 300));
      } else if (v.tipo === "busca") {
        setPai(null); setTruncado(false);
        setItens(await motor.buscarNome(v.caminho, v.texto));
      }
    } catch (e) { setErro(texto(e)); setItens([]); } finally { setCarregando(false); }
  }, [motor, ocultos, raizesDeBusca]);

  useEffect(() => { if (vista.tipo !== "inicio") void carregar(vista); }, [vista, carregar]);

  function texto(e: unknown) { return e instanceof Error ? e.message : typeof e === "string" ? e : tx("Não deu certo."); }
  const abrir = (i: ItemDePasta) => {
    if (i.pasta) { setBusca(""); setVista({ tipo: "pasta", caminho: i.caminho }); return; }
    if (motor.recursos.extrair && ehCompactado(i.nome)) { setPainel({ tipo: "abrir", caminho: i.caminho, direto: ajustes.autoExtrair }); return; }
    // PDF, Word, Excel, PowerPoint, CSV e texto abrem no leitor do próprio Vlop Clean
    if (aoAbrirDocumento && motor.documentos && leitorAbre(i.nome)) { aoAbrirDocumento({ caminho: i.caminho, nome: i.nome, externo: false, galeria: ehImagem(i.nome) ? itens.filter((x) => !x.pasta && ehImagem(x.nome)).slice(0, 200).map((x) => ({ caminho: x.caminho, nome: x.nome, bytes: x.bytes })) : undefined }); return; }
    if (motor.recursos.abrirArquivos) void motor.abrirArquivo(i.caminho).catch((e) => setErro(texto(e)));
    else setMsg(tx("Esta versão não abre arquivos."));
  };
  const pastaAtual = vista.tipo === "pasta" ? vista.caminho : null;
  /** Android: folha de compartilhar do sistema. Computador (sem folha de compartilhar): mostra o arquivo na pasta. */
  const podeCompartilhar = !!motor.compartilharArquivos;
  async function compartilhar(lista: ItemDePasta[]) {
    setErro(""); setMsg("");
    const arquivos = lista.filter((i) => !i.pasta);
    if (!arquivos.length) { setErro(lista.length ? tx("Pastas não dá para compartilhar direto: compacte antes (Compactar) e compartilhe o arquivo.") : tx("Marque o que quer compartilhar.")); return; }
    if (arquivos.length < lista.length) setMsg(tx("As pastas marcadas ficaram de fora: compacte antes para compartilhar."));
    try {
      if (motor.compartilharArquivos) await motor.compartilharArquivos(arquivos.map((i) => i.caminho));
      else if (motor.recursos.abrirPasta) await motor.abrirPasta(pastaDoArquivo(arquivos[0].caminho));
    } catch (e) { setErro(texto(e)); }
  }
  const trilha = useMemo(() => {
    if (!pastaAtual) return [] as { rotulo: string; caminho: string }[];
    const sep = pastaAtual.includes("\\") ? "\\" : "/";
    const partes = pastaAtual.split(/[\\/]+/).filter(Boolean);
    const unix = pastaAtual.startsWith("/");
    const lista = partes.map((p, i) => ({ rotulo: p, caminho: (unix ? sep : "") + partes.slice(0, i + 1).join(sep) + (!unix && i === 0 ? sep : "") }));
    // esconde os níveis acima do armazenamento (ex.: /storage/emulated)
    const raiz = armaz.map((a) => a.caminho.replace(/[\\/]+$/, "")).filter((r) => pastaAtual.startsWith(r)).sort((a, b) => b.length - a.length)[0];
    return raiz ? lista.filter((t) => t.caminho.replace(/[\\/]+$/, "").length >= raiz.length) : lista;
  }, [pastaAtual, armaz]);

  async function criarPasta() {
    if (!pastaAtual || nova === null) return;
    try { await motor.novaPasta(pastaAtual, nova); setNova(null); setMsg(tx("Pasta criada.")); void carregar(vista); } catch (e) { setErro(texto(e)); }
  }
  async function renomear() {
    if (!renomeando) return;
    try { await motor.renomear(renomeando.caminho, renomeando.nome); setRenomeando(null); setMsg(tx("Renomeado.")); void carregar(vista); } catch (e) { setErro(texto(e)); }
  }
  const [perguntando, setPerguntando] = useState<null | "escolher" | "definitivo">(null);
  const emQuarentena = pastaAtual !== null && nomeDe(pastaAtual) === QUARENTENA;
  const semLixeira = emQuarentena || (vista.tipo === "colecao" && vista.id === "quarentena");
  const escolhidos = () => itens.filter((i) => marcados.has(i.caminho));
  function perguntar() {
    if (!escolhidos().length) { setErro(tx("Marque o que quer excluir.")); return; }
    setErro(""); setPerguntando("escolher");
  }
  async function lixeira() {
    const lista = escolhidos().map((i) => i.caminho);
    setPerguntando(null);
    try {
      const r = await motor.paraLixeira(lista);
      setDesfazer(r.movidos);
      setMsg(tf`${r.movidos.length} item(ns) na lixeira do Vlop Clean (pasta “${QUARENTENA}”, em Coleções › Quarentena). Dá para desfazer.${r.falhas.length ? tf` ${r.falhas.length} falharam.` : ""}`);
      void carregar(vista);
    } catch (e) { setErro(texto(e)); }
  }
  async function excluirDeVez() {
    const lista = escolhidos().map((i) => i.caminho);
    setPerguntando(null);
    try {
      const r = await motor.apagarDeVez(lista);
      setDesfazer([]);
      setMsg(tf`${r.apagados} item(ns) excluído(s) de vez.${r.falhas.length ? tf` ${r.falhas.length} não deu: ${r.falhas[0]}` : ""}`);
      void carregar(vista);
    } catch (e) { setErro(texto(e)); }
  }
  /** Dentro da quarentena: devolve cada item para a pasta de onde ele saiu (a pasta acima da quarentena). */
  async function restaurar() {
    const sep = pastaAtual && pastaAtual.includes("\\") ? "\\" : "/";
    const acima = pastaAtual ? pastaAtual.replace(/[\\/]+$/, "").split(/[\\/]/).slice(0, -1).join(sep) || sep : "";
    const lista: Movimento[] = escolhidos().map((i) => ({ de: i.caminho, para: `${acima}${sep}${i.nome}`, motivo: "restaurar" }));
    if (!lista.length) { setErro(tx("Marque o que quer restaurar.")); return; }
    try {
      const r = await motor.desfazer(lista.map((m) => ({ de: m.para, para: m.de, motivo: m.motivo })));
      setMsg(tf`${r.movidos.length} item(ns) voltaram para ${nomeDe(acima)}.${r.falhas.length ? tf` ${r.falhas.length} não deu (já existe algo com o mesmo nome?).` : ""}`);
      void carregar(vista);
    } catch (e) { setErro(texto(e)); }
  }
  /** Sobe uma pasta (ou volta ao início dos armazenamentos). Serve ao botão ← e ao "voltar" do aparelho. */
  function subir() {
    if (pastaAtual && pai && armaz.every((a) => a.caminho.replace(/[\\/]+$/, "") !== pastaAtual.replace(/[\\/]+$/, ""))) setVista({ tipo: "pasta", caminho: pai });
    else setVista({ tipo: "inicio" });
  }
  useEffect(() => {
    if (vista.tipo === "inicio") return;
    return registrarVoltar(2, () => { subir(); return true; });
  }); // sem lista de dependências: sempre enxerga a pasta de agora
  useEffect(() => {
    if (perguntando === null && nova === null && !renomeando) return;
    return registrarVoltar(3, () => { setPerguntando(null); setNova(null); setRenomeando(null); return true; });
  }, [perguntando, nova, renomeando]);
  const todosMarcados = itens.length > 0 && itens.every((i) => marcados.has(i.caminho));
  const marcarTodos = () => setMarcados(todosMarcados ? new Set() : new Set(itens.map((i) => i.caminho)));
  const inverter = () => setMarcados(new Set(itens.filter((i) => !marcados.has(i.caminho)).map((i) => i.caminho)));
  async function voltar() { const r = await motor.desfazer(desfazer); setDesfazer([]); setMsg(tf`${r.movidos.length} item(ns) voltaram ao lugar.`); void carregar(vista); }
  const alternar = (c: string) => setMarcados((m) => { const n = new Set(m); if (n.has(c)) n.delete(c); else n.add(c); return n; });

  // ------------------------------------------------------------ início (como o menu lateral do Solid)
  if (vista.tipo === "inicio") {
    return (
      <div className="space-y-4">
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        <Cartao titulo={tx("Armazenamentos")}>
          {armaz.length === 0 && <p className="text-sm text-suave">{tx("Nenhum armazenamento encontrado ainda.")}</p>}
          <ul className="space-y-2">{armaz.map((a) => {
            const usado = a.total ? Math.round(((a.total - a.livre) / a.total) * 100) : 0;
            return (
              <li key={a.caminho}><button className="w-full rounded-xl border border-borda bg-white/5 p-3 text-left hover:bg-white/10" onClick={() => setVista({ tipo: "pasta", caminho: a.caminho })}>
                <div className="flex justify-between gap-2 text-sm"><span className="flex items-center gap-2"><Icone nome="disco" tam={18} />{tx(a.rotulo)}</span><span className="num text-xs text-suave">{tf`${bytes(a.livre)} livres de ${bytes(a.total)}`}</span></div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-neon" style={{ width: `${usado}%` }} /></div>
              </button></li>
            );
          })}</ul>
        </Cartao>
        {favoritos.length > 0 && (
          <Cartao titulo={tx("Favoritos")}>
            <ul className="grid gap-2 sm:grid-cols-2">{favoritos.map((f) => <li key={f.id}><button className="flex w-full items-center gap-3 rounded-xl border border-borda bg-white/5 px-3 py-3 text-left text-sm hover:bg-white/10" onClick={() => setVista({ tipo: "pasta", caminho: f.caminho })}><span className="text-neon"><Icone nome="pasta" tam={20} /></span>{tExato(f.rotulo)}</button></li>)}</ul>
          </Cartao>
        )}
        <Cartao titulo={tx("Coleções")}>
          <ul className="grid gap-2 sm:grid-cols-2">{COLECOES.map((c) => <li key={c.id}><button className="flex w-full items-center gap-3 rounded-xl border border-borda bg-white/5 px-3 py-3 text-left text-sm hover:bg-white/10" onClick={() => setVista({ tipo: "colecao", id: c.id, rotulo: c.rotulo })}><span className="text-neon"><Icone nome={c.icone} tam={20} /></span>{tx(c.rotulo)}</button></li>)}</ul>
        </Cartao>
      </div>
    );
  }

  const titulo = vista.tipo === "colecao" ? tx(vista.rotulo) : vista.tipo === "busca" ? tf`Busca: “${vista.texto}”` : nomeDe(vista.caminho);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Botao className="!min-h-10 !px-3" aria-label={tx("Voltar")} onClick={subir}>←</Botao>
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{titulo}</h2>
        <Botao className="!min-h-10 !px-3" aria-label={tx("Início")} onClick={() => setVista({ tipo: "inicio" })}><Icone nome="inicio" tam={18} /></Botao>
      </div>
      {pastaAtual && (
        <nav aria-label={tx("Caminho")} className="flex flex-wrap items-center gap-1 text-xs text-suave">
          {trilha.map((t, i) => <span key={t.caminho} className="flex items-center gap-1">{i > 0 && "›"}<button className="rounded px-1 py-0.5 hover:text-texto" onClick={() => setVista({ tipo: "pasta", caminho: t.caminho })}>{t.rotulo}</button></span>)}
        </nav>
      )}
      {painel?.tipo === "abrir" && <PainelCompactado key={painel.caminho} caminho={painel.caminho} direto={painel.direto} aoFechar={() => setPainel(null)} aoExtrair={() => void carregar(vista)} />}
      {painel?.tipo === "compactar" && <PainelCompactar caminhos={painel.caminhos} aoFechar={() => setPainel(null)} aoCriar={() => { setMarcados(new Set()); void carregar(vista); }} />}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (busca.trim()) setVista({ tipo: "busca", caminho: pastaAtual ?? raizesDeBusca[0] ?? "", texto: busca.trim() }); }}>
        <input className="min-h-10 w-full rounded-xl border border-borda bg-white/5 px-3 text-sm outline-none focus:border-neon" placeholder={pastaAtual ? tx("Buscar nesta pasta…") : tx("Buscar pelo nome…")} value={busca} onChange={(e) => setBusca(e.target.value)} />
        <Botao disabled={!busca.trim()}>{tx("Buscar")}</Botao>
      </form>
      <div className="flex flex-wrap gap-2">
        {pastaAtual && <Botao onClick={() => setNova("")}>{tx("＋ Nova pasta")}</Botao>}
        {pastaAtual && <Botao onClick={() => setOcultos((o) => !o)}>{ocultos ? tx("Esconder ocultos") : tx("Mostrar ocultos")}</Botao>}
        {itens.length > 0 && vista.tipo !== "busca" && <Botao onClick={marcarTodos}>{todosMarcados ? tx("Desmarcar tudo") : tx("Selecionar tudo")}</Botao>}
        {marcados.size > 0 && marcados.size < itens.length && <Botao onClick={inverter}>{tx("Inverter seleção")}</Botao>}
        {marcados.size > 0 && emQuarentena && <Botao onClick={() => void restaurar()}>{tf`Restaurar (${marcados.size})`}</Botao>}
        {marcados.size > 0 && (podeCompartilhar || motor.recursos.abrirPasta) && <Botao onClick={() => void compartilhar(escolhidos())}><Icone nome={podeCompartilhar ? "compartilhar" : "pasta"} tam={18} />{podeCompartilhar ? tf`Compartilhar (${marcados.size})` : tx("Mostrar na pasta")}</Botao>}
        {marcados.size > 0 && motor.compactar && <Botao onClick={() => setPainel({ tipo: "compactar", caminhos: escolhidos().map((i) => i.caminho) })}>{tf`Compactar (${marcados.size})`}</Botao>}
        {marcados.size > 0 && <Botao variante="perigo" onClick={perguntar}>{tf`Excluir (${marcados.size})`}</Botao>}
        {desfazer.length > 0 && <Botao onClick={voltar}>{tx("Desfazer")}</Botao>}
      </div>
      {nova !== null && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void criarPasta(); }}>
          <input autoFocus className="min-h-10 w-full rounded-xl border border-borda bg-white/5 px-3 text-sm outline-none focus:border-neon" placeholder={tx("Nome da pasta")} value={nova} onChange={(e) => setNova(e.target.value)} />
          <Botao variante="primario">{tx("Criar")}</Botao><Botao type="button" onClick={() => setNova(null)}>{tx("Cancelar")}</Botao>
        </form>
      )}
      {renomeando && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void renomear(); }}>
          <input autoFocus className="min-h-10 w-full rounded-xl border border-borda bg-white/5 px-3 text-sm outline-none focus:border-neon" value={renomeando.nome} onChange={(e) => setRenomeando({ ...renomeando, nome: e.target.value })} />
          <Botao variante="primario">{tx("Renomear")}</Botao><Botao type="button" onClick={() => setRenomeando(null)}>{tx("Cancelar")}</Botao>
        </form>
      )}
      {perguntando && (
        <div role="alertdialog" aria-label={tx("Como excluir")} className="space-y-3 rounded-2xl border border-erro/40 bg-erro/10 p-4">
          <div>
            <p className="mb-1 text-xs font-semibold">{t("Estes são os itens marcados:")}</p>
            <ul className="max-h-48 space-y-1 overflow-auto text-xs">
              {escolhidos().map((i) => (
                <li key={i.caminho} className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 break-all">{i.caminho}</span>
                  {!i.pasta && <span className="num flex-none text-suave">{bytes(i.bytes)}</span>}
                </li>
              ))}
            </ul>
          </div>
          {perguntando === "escolher" ? (
            <>
              <p className="text-sm">{tf`O que fazer com ${marcados.size} ${marcados.size === 1 ? tx("item") : tx("itens")}?`}</p>
              <div className="flex flex-wrap gap-2">
                {!semLixeira && <Botao variante="primario" onClick={() => void lixeira()}>{tx("Enviar para a lixeira")}</Botao>}
                <Botao variante="perigo" onClick={() => setPerguntando("definitivo")}>{tx("Excluir permanentemente")}</Botao>
                <Botao onClick={() => setPerguntando(null)}>{tx("Cancelar")}</Botao>
              </div>
              {!semLixeira && <p className="text-xs text-suave">{tf`A lixeira guarda tudo na pasta “${QUARENTENA}” e dá para desfazer. Excluir permanentemente não tem volta.`}</p>}
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-erro">{tf`Excluir ${marcados.size} ${marcados.size === 1 ? tx("item") : tx("itens")} para sempre? Isso não pode ser desfeito.`}</p>
              <div className="flex flex-wrap gap-2"><Botao variante="perigo" onClick={() => void excluirDeVez()}>{tx("Sim, excluir para sempre")}</Botao><Botao onClick={() => setPerguntando("escolher")}>{tx("Voltar")}</Botao></div>
            </>
          )}
        </div>
      )}
      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {msg && <Aviso tom="ok">{msg}</Aviso>}
      {carregando && <p className="text-sm text-suave">{tx("Carregando…")}</p>}
      {!carregando && itens.length === 0 && !erro && <p className="text-sm text-suave">{tx("Nada por aqui.")}</p>}
      <ul className="divide-y divide-borda overflow-hidden rounded-2xl border border-borda">
        {itens.map((i) => (
          <li key={i.caminho} className="flex items-center gap-2 px-2 py-1.5 hover:bg-white/5">
            <input type="checkbox" aria-label={tf`Marcar ${i.nome}`} className="h-5 w-5 flex-none accent-neon" checked={marcados.has(i.caminho)} onChange={() => alternar(i.caminho)} />
            <button className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left" onClick={() => abrir(i)}>
              {!i.pasta && ehImagem(i.nome) && motor.documentos ? <Miniatura caminho={i.caminho} nome={i.nome} bytes={i.bytes} lado={44} /> : <span className="text-neon" aria-hidden="true"><Icone nome={i.pasta ? "pasta" : TIPO_ICONE(i.categoria)} tam={22} /></span>}
              <span className="min-w-0"><span className="block truncate text-sm">{i.nome}</span>
                <span className="num block text-xs text-suave">{i.pasta ? `${i.itens} ${i.itens === 1 ? tx("item") : tx("itens")}` : bytes(i.bytes)}{i.modificado ? ` · ${quando(i.modificado)}` : ""}</span></span>
            </button>
            {!i.pasta && podeCompartilhar && <button className="flex-none rounded-lg px-2 py-2 text-xs text-suave hover:text-texto" aria-label={tf`Compartilhar ${i.nome}`} onClick={() => void compartilhar([i])}><Icone nome="compartilhar" tam={18} /></button>}
            <button className="flex-none rounded-lg px-2 py-2 text-xs text-suave hover:text-texto" aria-label={tf`Renomear ${i.nome}`} onClick={() => setRenomeando({ caminho: i.caminho, nome: i.nome })}><Icone nome="editar" tam={18} /></button>
          </li>
        ))}
      </ul>
      {truncado && <p className="text-xs text-suave">{tx("Mostrando só os primeiros itens. Use a busca para achar o resto.")}</p>}
    </div>
  );
}
