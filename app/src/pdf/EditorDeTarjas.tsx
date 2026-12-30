import { useEffect, useRef, useState } from "react";
import { Botao } from "../ui";
import type { Miniaturas } from "./navegador.ts";
import { MAX_TARJAS, lerTarjas, tarjaEntre, type Tarja } from "./tarjas.ts";
import { t as tx, tf } from "../i18n";

const estilo = (t: Tarja) => ({ left: `${t.x * 100}%`, top: `${t.y * 100}%`, width: `${t.w * 100}%`, height: `${t.h * 100}%` });

/** Mostra a página e deixa a pessoa arrastar o dedo (ou o mouse) para cobrir o que quer esconder. */
export function EditorDeTarjas({ dados, senha, valor, aoMudar }: { dados: Uint8Array; senha?: string; valor: string; aoMudar: (t: string) => void }) {
  const [mini, setMini] = useState<Miniaturas | null>(null);
  const [problema, setProblema] = useState("");
  const [pagina, setPagina] = useState(1);
  const [img, setImg] = useState<{ url: string; proporcao: number } | null>(null);
  const [nova, setNova] = useState<Tarja | null>(null);
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const tarjas = lerTarjas(valor);

  useEffect(() => {
    let vivo = true; let aberta: Miniaturas | null = null;
    setMini(null); setProblema(""); setPagina(1);
    import("./navegador.ts").then((m) => m.abrirMiniaturas(dados, senha)).then((m) => { if (!vivo) { m.fechar(); return; } aberta = m; setMini(m); })
      .catch((e: unknown) => { if (vivo) setProblema(e instanceof Error && /senha|password/i.test(e.message) ? tx("Digite a senha abaixo para ver a página.") : tx("Não consegui mostrar a página.")); });
    return () => { vivo = false; aberta?.fechar(); };
  }, [dados, senha]);
  useEffect(() => {
    if (!mini) return;
    let vivo = true; setImg(null);
    mini.desenhar(pagina, 640).then((r) => { if (vivo) setImg(r); }).catch(() => { if (vivo) setProblema(tx("Não consegui mostrar a página.")); });
    return () => { vivo = false; };
  }, [mini, pagina]);

  if (problema) return <p className="mt-3 text-xs text-suave">{problema}</p>;
  if (!mini) return <p className="mt-3 text-xs text-suave">{tx("Carregando a página…")}</p>;
  const salvar = (l: Tarja[]) => aoMudar(l.length ? JSON.stringify(l.slice(0, MAX_TARJAS)) : "");
  const ponto = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  const entre = (e: React.PointerEvent<HTMLDivElement>) => { const a = inicio.current; if (!a) return null; const b = ponto(e); return tarjaEntre(pagina, a.x, a.y, b.x, b.y); };
  const parar = () => { inicio.current = null; setNova(null); };

  return (
    <div className="mt-3" data-testid="editor-de-tarjas">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <button type="button" aria-label={tx("Página anterior")} disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)} className="grid size-11 place-items-center rounded-full border border-borda text-lg disabled:opacity-30">‹</button>
        <p className="min-w-0 flex-1 text-center text-xs text-suave" aria-live="polite">{tf`Página ${pagina} de ${mini.total} · ${tarjas.length} ${tarjas.length === 1 ? tx("tarja") : tx("tarjas")}`}</p>
        <button type="button" aria-label={tx("Próxima página")} disabled={pagina >= mini.total} onClick={() => setPagina((p) => p + 1)} className="grid size-11 place-items-center rounded-full border border-borda text-lg disabled:opacity-30">›</button>
      </div>
      <p className="mb-2 text-center text-xs text-suave">{tx("Arraste sobre o que quer esconder. Para tirar uma tarja, toque nela.")}</p>
      <div className="mx-auto max-w-[34rem] px-3">
        <div role="application" aria-label={tf`Página ${pagina}. Arraste para cobrir.`} data-testid="pagina-de-tarjas"
          onPointerDown={(e) => { if (!img || (e.target as HTMLElement).closest("button")) return; e.currentTarget.setPointerCapture(e.pointerId); inicio.current = ponto(e); }}
          onPointerMove={(e) => { if (inicio.current) setNova(entre(e)); }}
          onPointerUp={(e) => { const t = entre(e); if (t) salvar([...tarjas, t]); parar(); }}
          onPointerCancel={parar}
          className="relative cursor-crosshair touch-none select-none overflow-hidden rounded-lg border-2 border-white/20 bg-white" style={{ aspectRatio: img ? `1 / ${img.proporcao}` : "3 / 4" }}>
          {img ? <img src={img.url} alt="" draggable={false} className="pointer-events-none block size-full" /> : <span className="absolute inset-0 grid place-items-center text-xs text-neutral-400">…</span>}
          {tarjas.map((t, i) => t.p === pagina && <button key={i} type="button" aria-label={tx("Tirar tarja")} onClick={() => salvar(tarjas.filter((_, k) => k !== i))} className="absolute bg-black outline-offset-2 focus-visible:outline-2 focus-visible:outline-red-500" style={estilo(t)} />)}
          {nova && <span aria-hidden className="absolute bg-black/70" style={estilo(nova)} />}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Botao disabled={!tarjas.length} onClick={() => salvar(tarjas.slice(0, -1))}>{tx("Desfazer a última")}</Botao>
        <Botao disabled={!tarjas.length} onClick={() => salvar([])}>{tx("Limpar tudo")}</Botao>
      </div>
    </div>
  );
}
