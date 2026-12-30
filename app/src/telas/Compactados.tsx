import { useCallback, useEffect, useRef, useState } from "react";
import { useMotor } from "../estado";
import { bytes, nomeDoArquivo, pastaDeExtracao, pastaDoArquivo } from "../formato";
import type { ConteudoCompactado, ProgressoArquivo, ResultadoExtracao } from "../ponte";
import { Aviso, Botao, Cartao, Interruptor } from "../ui";
import { t as tx, tf } from "../i18n";

const campo = "min-h-11 w-full rounded-xl border border-borda bg-black/20 px-3 text-sm";
const texto = (e: unknown) => (e instanceof Error ? e.message : typeof e === "string" ? e : tx("Não deu certo."));

/** Pergunta o andamento enquanto um trabalho longo roda (o plugin responde em outro fio). */
function useAndamento(ativo: boolean) {
  const motor = useMotor();
  const [p, setP] = useState<ProgressoArquivo | null>(null);
  useEffect(() => {
    if (!ativo || !motor.progressoArquivo) { setP(null); return; }
    let vivo = true;
    const t = window.setInterval(() => { void motor.progressoArquivo?.().then((x) => { if (vivo) setP(x); }).catch(() => undefined); }, 600);
    return () => { vivo = false; window.clearInterval(t); };
  }, [ativo, motor]);
  return p;
}

function Barra({ p, rotulo }: { p: ProgressoArquivo | null; rotulo: string }) {
  const pct = p && p.total > 0 ? Math.min(100, Math.round((p.feitos / p.total) * 100)) : null;
  return (
    <div className="space-y-1.5" role="status" aria-live="polite">
      <div className="flex items-center gap-2 text-sm"><span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-neon/30 border-t-neon" />{rotulo}{pct !== null ? ` · ${pct}%` : "…"}</div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full bg-neon transition-all ${pct === null ? "w-1/3 animate-pulse" : ""}`} style={pct === null ? undefined : { width: `${pct}%` }} /></div>
      {p?.atual && <div className="truncate text-xs text-suave">{p.atual}{p.total > 0 ? tf` · ${bytes(p.feitos)} de ${bytes(p.total)}` : ""}</div>}
    </div>
  );
}

/** Um arquivo compactado aberto: mostra o que tem dentro e extrai aqui ou em outra pasta, com senha se precisar. */
export function PainelCompactado({ caminho, aoFechar, aoExtrair, direto = false }: { caminho: string; aoFechar: () => void; aoExtrair?: (pasta: string) => void; direto?: boolean }) {
  const motor = useMotor();
  const [conteudo, setConteudo] = useState<ConteudoCompactado | null>(null);
  const [destino, setDestino] = useState(pastaDeExtracao(caminho));
  const [senha, setSenha] = useState("");
  const [pedeSenha, setPedeSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState<ResultadoExtracao | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [busca, setBusca] = useState("");
  const andamento = useAndamento(ocupado);
  const iniciou = useRef(false);

  const ler = useCallback(async (s = senha) => {
    setErro(""); setPedeSenha(false);
    try { const c = await motor.listarCompactado(caminho, s); setConteudo(c); setMarcados(new Set(c.nomes)); } catch (e) { const m = texto(e); setErro(m); if (s || /senha|password/i.test(m)) setPedeSenha(true); }
  }, [motor, caminho, senha]);

  const extrair = useCallback(async (dest: string, s = senha, escolhidos?: string[]) => {
    setOcupado(true); setErro(""); setResultado(null);
    try { const r = await motor.extrair(caminho, dest, s, escolhidos); setResultado(r); aoExtrair?.(r.destino); }
    catch (e) { const m = texto(e); setErro(m); if (/senha|password/i.test(m)) setPedeSenha(true); }
    setOcupado(false);
  }, [motor, caminho, senha, aoExtrair]);

  useEffect(() => {
    if (iniciou.current) return; iniciou.current = true;
    // "Extrair aqui" / extrair direto: não abre a lista nem pede confirmação, só extrai e mostra o resultado
    if (direto) void extrair(pastaDeExtracao(caminho));
    else void ler();
  }, [ler, extrair, direto, caminho]);

  return (
    <Cartao titulo={nomeDoArquivo(caminho)}>
      <div className="space-y-3">
        {conteudo && (
          <div>
            <p className="text-sm text-suave">{tf`${conteudo.itens} ${conteudo.itens === 1 ? tx("arquivo") : tx("arquivos")} · ${bytes(conteudo.bytes)} descompactado · ${conteudo.formato.toUpperCase()}`}</p>
            <div className="mt-2 flex gap-2">
              <input className={campo} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={tx("Buscar no arquivo…")} aria-label={tx("Buscar no arquivo")} />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Botao onClick={() => setMarcados(new Set(conteudo.nomes))}>{tx("Marcar tudo")}</Botao>
              <Botao onClick={() => setMarcados(new Set())}>{tx("Desmarcar tudo")}</Botao>
              <span className="self-center text-xs text-suave">{tf`${marcados.size} de ${conteudo.nomes.length} marcados`}</span>
            </div>
            <ul tabIndex={0} aria-label={tx("Conteúdo do arquivo")} onWheel={(e) => { const el = e.currentTarget; if (el.scrollHeight > el.clientHeight) { el.scrollTop += e.deltaY; e.stopPropagation(); } }} className="rolagem mt-2 max-h-72 overflow-y-auto overflow-x-hidden rounded-xl bg-black/20 p-1 text-sm">
              {conteudo.nomes.map((n, i) => ({ n, i })).filter(({ n }) => !busca.trim() || n.toLowerCase().includes(busca.trim().toLowerCase())).slice(0, 400).map(({ n, i }) => (
                <li key={n}>
                  <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2 hover:bg-white/5">
                    <input type="checkbox" className="h-4 w-4 shrink-0 accent-neon" checked={marcados.has(n)} onChange={() => setMarcados((m) => { const novo = new Set(m); if (novo.has(n)) novo.delete(n); else novo.add(n); return novo; })} />
                    <span className="min-w-0 flex-1 break-all text-xs">{n}</span>
                    {conteudo.tamanhos?.[i] !== undefined && <span className="shrink-0 text-xs text-suave">{bytes(conteudo.tamanhos[i])}</span>}
                  </label>
                </li>
              ))}
              {conteudo.itens > conteudo.nomes.length && <li className="px-2 py-1 text-xs text-suave">{tf`…lista cortada em ${conteudo.nomes.length} de ${conteudo.itens} itens (use “Extrair tudo”).`}</li>}
            </ul>
          </div>
        )}
        {(pedeSenha || conteudo?.protegido) && !resultado && !ocupado && (
          <div className="space-y-1.5">
            {conteudo && <p className="text-sm">{tx("Este arquivo tem senha. Digite a senha e toque em extrair.")}</p>}
            <div className="flex gap-2">
              <input className={campo} type="password" autoComplete="off" value={senha} onChange={(e) => { setSenha(e.target.value); setErro(""); }} placeholder={tx("Senha do arquivo")} aria-label={tx("Senha do arquivo")} />
              {!conteudo && <Botao variante="primario" disabled={!senha} onClick={() => { if (direto) void extrair(pastaDeExtracao(caminho), senha); else void ler(senha); }}>{direto ? tx("Extrair") : tx("Abrir")}</Botao>}
            </div>
          </div>
        )}
        {!ocupado && !resultado && conteudo && (
          <div className="space-y-2">
            <div className="flex gap-2">
              <input className={campo} value={destino} onChange={(e) => setDestino(e.target.value)} aria-label={tx("Pasta de destino")} />
              <Botao onClick={async () => { const p = await motor.escolherPasta(); if (p) setDestino(p); }}>{tx("Escolher…")}</Botao>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <button className="rounded-full border border-borda px-3 py-1.5 text-suave" onClick={() => setDestino(pastaDeExtracao(caminho))}>{tx("Pasta com o nome do arquivo")}</button>
              <button className="rounded-full border border-borda px-3 py-1.5 text-suave" onClick={() => setDestino(pastaDoArquivo(caminho))}>{tx("Mesma pasta do arquivo")}</button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Botao variante="primario" disabled={!destino.trim() || marcados.size === 0 || (!!conteudo.protegido && !senha)} onClick={() => void extrair(destino, senha, marcados.size === conteudo.nomes.length ? undefined : Array.from(marcados))}>
                {marcados.size === conteudo.nomes.length ? tx("Extrair tudo") : tf`Extrair marcados (${marcados.size})`}
              </Botao>
              {motor.recursos.abrirArquivos && <Botao onClick={() => void motor.abrirArquivo(caminho).catch((e) => setErro(texto(e)))}>{tx("Abrir com outro app")}</Botao>}
            </div>
            <p className="text-xs text-suave">{tx("Nada é sobrescrito: se já existir um arquivo com o mesmo nome, o novo ganha “(1)”.")}</p>
          </div>
        )}
        {ocupado && (
          <div className="space-y-2">
            <Barra p={andamento} rotulo={tx("Extraindo — jogos grandes demoram, não travou")} />
            {motor.cancelarArquivo && <Botao onClick={() => void motor.cancelarArquivo?.()}>{tx("Cancelar")}</Botao>}
          </div>
        )}
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        {resultado && (
          <Aviso tom="ok">
            <div>{tf`${resultado.arquivos} arquivos extraídos (${bytes(resultado.bytes)}) em ${resultado.destino}.`}</div>
            {resultado.pulados.length > 0 && <div className="mt-1 text-xs">{tf`${resultado.pulados.length} itens inseguros foram ignorados.`}</div>}
          </Aviso>
        )}
        <div className="flex justify-end"><Botao onClick={aoFechar}>{resultado ? tx("Pronto") : tx("Fechar")}</Botao></div>
      </div>
    </Cartao>
  );
}

/** Compactar o que está marcado: ZIP, 7z ou TAR.GZ. */
export function PainelCompactar({ caminhos, aoFechar, aoCriar }: { caminhos: string[]; aoFechar: () => void; aoCriar?: () => void }) {
  const motor = useMotor();
  const pasta = pastaDoArquivo(caminhos[0] ?? "");
  const sep = pasta.includes("\\") ? "\\" : "/";
  const [formato, setFormato] = useState<"zip" | "7z" | "tgz">("zip");
  const [nome, setNome] = useState(caminhos.length === 1 ? nomeDoArquivo(caminhos[0]).replace(/\.[^.]+$/, "") : tx("Arquivos"));
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [feito, setFeito] = useState<{ destino: string; arquivos: number; bytes: number } | null>(null);
  const andamento = useAndamento(ocupado);
  const ext = formato === "tgz" ? "tar.gz" : formato;
  const [proteger, setProteger] = useState(false);
  const [senha, setSenha] = useState("");
  const [repetida, setRepetida] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const usaSenha = proteger && formato !== "tgz";
  const falta = !usaSenha ? "" : senha.length < 4 ? tx("A senha precisa de pelo menos 4 caracteres.") : senha !== repetida ? tx("As duas senhas não são iguais.") : "";

  async function criar() {
    if (!motor.compactar || falta) return;
    setOcupado(true); setErro("");
    try { const r = await motor.compactar(caminhos, `${pasta}${sep}${nome.trim() || tx("Arquivos")}.${ext}`, formato, usaSenha ? senha : ""); setSenha(""); setRepetida(""); setFeito(r); aoCriar?.(); }
    catch (e) { setErro(texto(e)); }
    setOcupado(false);
  }

  return (
    <Cartao titulo={tf`Compactar ${caminhos.length} ${caminhos.length === 1 ? tx("item") : tx("itens")}`}>
      <div className="space-y-3">
        {!ocupado && !feito && (
          <>
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={tx("Formato")}>
              {([["zip", "ZIP", tx("O mais comum")], ["7z", "7z", tx("Costuma ficar menor")], ["tgz", "TAR.GZ", tx("Linux, sem senha")]] as const).map(([id, r, d]) => (
                <button key={id} role="radio" aria-checked={formato === id} onClick={() => setFormato(id)} className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2 text-left ${formato === id ? "border-neon bg-neon/15" : "border-borda"}`}>
                  <span aria-hidden className={`grid size-5 flex-none place-items-center rounded-full border-2 ${formato === id ? "border-neon" : "border-suave/50"}`}>{formato === id && <span className="size-2.5 rounded-full bg-neon" />}</span>
                  <span><span className={`block text-sm font-semibold ${formato === id ? "text-neon" : ""}`}>{r}</span><span className="block text-xs text-suave">{d}</span></span>
                </button>
              ))}
            </div>
            {formato !== "tgz" && (
              <div className="space-y-2 rounded-xl border border-borda p-3">
                <div className="flex items-center justify-between gap-3"><span className="text-sm">{tx("Proteger com senha")}</span><Interruptor ligado={proteger} aoMudar={setProteger} rotulo={tx("Proteger com senha")} /></div>
                {proteger && (
                  <>
                    <input className={campo} type={verSenha ? "text" : "password"} autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder={tx("Senha")} aria-label={tx("Senha do novo arquivo")} />
                    <input className={campo} type={verSenha ? "text" : "password"} autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} placeholder={tx("Repita a senha")} aria-label={tx("Repita a senha")} />
                    <label className="flex min-h-9 items-center gap-2 text-xs text-suave"><input type="checkbox" className="size-4" checked={verSenha} onChange={(e) => setVerSenha(e.target.checked)} />{tx("Mostrar a senha")}</label>
                    {falta && senha && <p className="text-xs text-aviso">{falta}</p>}
                    <p className="text-xs text-suave">{tf`Guarde a senha: se esquecer, não dá para recuperar. ${formato === "zip" ? tx("O ZIP com senha abre no Vlop Clean, no 7-Zip e no WinRAR; o abridor do próprio Windows não abre. Os nomes dos arquivos continuam visíveis.") : tx("No 7z criado no celular, os nomes dos arquivos continuam visíveis.")} Os arquivos originais continuam no lugar, sem senha.`}</p>
                  </>
                )}
              </div>
            )}
            <div className="flex items-center gap-2"><input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} aria-label={tx("Nome do arquivo")} /><span className="text-sm text-suave">.{ext}</span></div>
            <div className="flex gap-2"><Botao variante="primario" disabled={!!falta} onClick={() => void criar()}>{tx("Compactar")}</Botao><Botao onClick={aoFechar}>{tx("Cancelar")}</Botao></div>
          </>
        )}
        {ocupado && (
          <div className="space-y-2">
            <Barra p={andamento} rotulo={tx("Compactando")} />
            {motor.cancelarArquivo && <Botao onClick={() => void motor.cancelarArquivo?.()}>{tx("Cancelar")}</Botao>}
          </div>
        )}
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        {feito && <><Aviso tom="ok">{tf`${feito.arquivos} arquivos em ${feito.destino} (${bytes(feito.bytes)}).`}</Aviso><div className="flex justify-end"><Botao onClick={aoFechar}>{tx("Pronto")}</Botao></div></>}
      </div>
    </Cartao>
  );
}
