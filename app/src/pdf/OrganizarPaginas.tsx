import { useEffect, useRef, useState, type PointerEvent as Toque } from "react";
import type { Miniaturas } from "./navegador.ts";
import { lerPaginas, todas } from "./paginas.ts";
import { mover } from "./preferencias.ts";
import { t as tx, tf } from "../i18n";

const MAX = 200;

function Folha({ n, mini }: { n: number; mini: Miniaturas }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState("");
  useEffect(() => {
    const el = caixa.current;
    if (!el || url) return;
    let vivo = true;
    const desenhar = () => { mini.desenhar(n, 240).then((r) => { if (vivo) setUrl(r.url); }).catch(() => undefined); };
    if (typeof IntersectionObserver === "undefined") { desenhar(); return () => { vivo = false; }; }
    const o = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); desenhar(); } }, { rootMargin: "300px" });
    o.observe(el);
    return () => { vivo = false; o.disconnect(); };
  }, [mini, n, url]);
  return (
    <div ref={caixa} className="grid aspect-[1/1.41] w-full place-items-center overflow-hidden rounded-lg bg-white">
      {url ? <img src={url} alt="" draggable={false} className="pointer-events-none size-full object-contain" /> : <span className="text-xs text-neutral-400">…</span>}
    </div>
  );
}

const BOTAO = "grid h-10 flex-1 place-items-center rounded-lg border border-borda text-base disabled:opacity-30";

/** Páginas em grade: arraste para mudar a ordem (ou use as setas) e toque no X para tirar. Escreve a ordem como "3, 1, 2".
 *  Para o dedo, o arrasto começa na miniatura; o resto do cartão continua rolando a tela. */
export function OrganizarPaginas({ dados, senha, texto, aoTexto }: { dados: Uint8Array; senha?: string; texto: string; aoTexto: (t: string) => void }) {
  const [mini, setMini] = useState<Miniaturas | null>(null);
  const [problema, setProblema] = useState("");
  const [arrastada, setArrastada] = useState<number | null>(null);
  const grade = useRef<HTMLOListElement>(null);
  useEffect(() => {
    let vivo = true; let aberta: Miniaturas | null = null;
    setMini(null); setProblema("");
    import("./navegador.ts").then((m) => m.abrirMiniaturas(dados, senha)).then((m) => { if (!vivo) { m.fechar(); return; } aberta = m; setMini(m); })
      .catch((e: unknown) => { if (vivo) setProblema(e instanceof Error && /senha|password/i.test(e.message) ? tx("Digite a senha abaixo para ver as páginas.") : tx("Não consegui mostrar as páginas. Escreva a nova ordem no campo abaixo.")); });
    return () => { vivo = false; aberta?.fechar(); };
  }, [dados, senha]);

  if (problema) return <p className="mt-3 text-xs text-suave">{problema}</p>;
  if (!mini) return <p className="mt-3 text-xs text-suave">{tx("Carregando as páginas…")}</p>;
  if (mini.total > MAX) return <p className="mt-3 text-xs text-suave">{tf`Este PDF tem mais de ${MAX} páginas: escreva a nova ordem no campo abaixo.`}</p>;

  let ordem = todas(mini.total);
  try { if (texto.trim()) ordem = lerPaginas(texto, mini.total); } catch { /* ordem digitada pela metade: mostra a original */ }
  const escrever = (l: number[]) => aoTexto(l.map((p) => p + 1).join(", "));

  const arrastar = (e: Toque) => {
    if (arrastada === null) return;
    // perto da borda de cima ou de baixo, a tela rola junto
    if (e.clientY < 90) window.scrollBy(0, -18); else if (e.clientY > window.innerHeight - 90) window.scrollBy(0, 18);
    const alvo = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-pagina-original]");
    if (!alvo || !grade.current?.contains(alvo)) return;
    const de = ordem.indexOf(arrastada), para = ordem.indexOf(Number(alvo.dataset.paginaOriginal));
    if (de !== para && para >= 0) escrever(mover(ordem, de, para));
  };

  return (
    <div className="mt-3" data-testid="organizar-paginas">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <p className="basis-full text-xs text-suave" aria-live="polite">{tf`Arraste as páginas para mudar a ordem. ${ordem.length} de ${mini.total} ${mini.total === 1 ? tx("página") : tx("páginas")}.`}</p>
        <button type="button" onClick={() => escrever([...ordem].reverse())} className="min-h-10 rounded-full border border-borda px-4 text-xs font-medium hover:bg-white/5">{tx("Inverter")}</button>
        <button type="button" disabled={!texto.trim()} onClick={() => aoTexto("")} className="min-h-10 rounded-full border border-borda px-4 text-xs font-medium hover:bg-white/5 disabled:opacity-40">{tx("Desfazer tudo")}</button>
      </div>
      <ol ref={grade} className="grid grid-cols-2 gap-3 min-[480px]:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {ordem.map((p, i) => (
          <li key={p} data-pagina-original={p} className={`rounded-xl border-2 p-1.5 transition ${arrastada === p ? "border-neon bg-neon/20" : "border-white/15 bg-white/[0.04]"}`}>
            <div className="cursor-grab touch-none select-none" aria-label={tf`Arrastar a página ${p + 1}`}
              onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); setArrastada(p); }}
              onPointerMove={arrastar} onPointerUp={() => setArrastada(null)} onPointerCancel={() => setArrastada(null)}>
              <Folha n={p + 1} mini={mini} />
            </div>
            <p className="my-1 text-center text-xs text-suave">{tf`Página ${p + 1}`}</p>
            <div className="flex gap-1.5">
              <button type="button" aria-label={tf`Mover a página ${p + 1} para antes`} disabled={i === 0} onClick={() => escrever(mover(ordem, i, i - 1))} className={BOTAO}>←</button>
              <button type="button" aria-label={tf`Mover a página ${p + 1} para depois`} disabled={i === ordem.length - 1} onClick={() => escrever(mover(ordem, i, i + 1))} className={BOTAO}>→</button>
              <button type="button" aria-label={tf`Tirar a página ${p + 1}`} disabled={ordem.length === 1} onClick={() => escrever(ordem.filter((x) => x !== p))} className={BOTAO}>×</button>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
