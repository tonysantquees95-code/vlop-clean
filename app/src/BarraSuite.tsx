// Menu padrão da suíte (modelo: Painel Dev): vidro, "Ir para…", opções agrupadas e trilho de atalhos.
// A mesma barra serve de coluna fixa (tablet e computador) e de gaveta (celular). Cada app traz o próprio logo, ícones e cores.
import { useEffect, useRef, useState, type ReactNode } from "react";
import "./barra-suite.css";
import { useT, t as tx } from "./i18n";

export interface ItemDaBarra { id: string; rotulo: string; icone: ReactNode }
export interface AtalhoDaBarra { rotulo: string; icone: ReactNode; fazer: () => void }
export type GrupoDaBarra = readonly [string, readonly string[]];

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Agrupa os itens na ordem pedida; o que não estiver em grupo nenhum vai para "Mais" (nada some do menu). */
export function agrupar(itens: readonly ItemDaBarra[], grupos: readonly GrupoDaBarra[]): [string, ItemDaBarra[]][] {
  const usados = new Set(grupos.flatMap(([, ids]) => ids));
  const saida: [string, ItemDaBarra[]][] = grupos.map(([t, ids]) => [t, ids.flatMap((id) => itens.filter((i) => i.id === id))]);
  saida.push([tx("Mais"), itens.filter((i) => !usados.has(i.id))]); // título traduzido na exibição
  return saida.filter(([, v]) => v.length);
}

export function BarraSuite({ logo, nome, sub, itens, grupos, aba, ir, atalhos, rodape, recolhida = false, aoRecolher, aoFechar, className = "", children }: {
  logo: ReactNode; nome: string; sub: string; itens: readonly ItemDaBarra[]; grupos: readonly GrupoDaBarra[]; aba: string; ir: (id: string) => void;
  atalhos: readonly AtalhoDaBarra[]; rodape?: ReactNode; children?: ReactNode; recolhida?: boolean; aoRecolher?: () => void; aoFechar?: () => void; className?: string;
}) {
  const t = useT();
  const [busca, setBusca] = useState("");
  const rolagem = useRef<HTMLElement>(null);
  // o item escolhido sempre aparece, mesmo em telas baixas
  useEffect(() => {
    const l = rolagem.current, x = l?.querySelector<HTMLElement>("[aria-current]");
    if (!l || !x) return;
    const a = x.getBoundingClientRect(), b = l.getBoundingClientRect();
    if (a.top < b.top || a.bottom > b.bottom) l.scrollTop += a.top - b.top - (b.height - a.height) / 2;
  }, [aba, recolhida]);
  const procura = semAcento(busca.trim());
  const visiveis = agrupar(itens.filter((i) => recolhida || semAcento(i.rotulo).includes(procura)), grupos);
  const atual = itens.find((i) => i.id === aba);
  return (
    <div className={`barra ${recolhida ? "recolhida" : ""} ${atalhos.length ? "" : "sem-atalhos"} ${className}`}>
      <div className="barra-menu">
        <div className="barra-topo">
          {logo}
          <div className="marca"><div className="barra-nome">{nome}</div><div className="barra-sub">{sub}</div></div>
          {aoRecolher && <button type="button" onClick={aoRecolher} aria-label={t(recolhida ? "Expandir a barra" : "Recolher a barra")} aria-expanded={!recolhida} className="barra-redondo">{recolhida ? "›" : "‹"}</button>}
          {aoFechar && <button type="button" onClick={aoFechar} aria-label={t("Fechar menu")} className="barra-redondo">✕</button>}
        </div>
        {!recolhida && <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={t("Ir para…")} aria-label={t("Procurar uma área")} className="barra-busca" />}
        <nav ref={rolagem} aria-label={t(aoFechar ? "Menu" : "Seções")} className="barra-lista">
          {!visiveis.length && <div className="barra-titulo">{t("Nenhuma área")}</div>}
          {visiveis.map(([titulo, lista]) => (
            <div key={titulo}>
              <div className="barra-titulo">{t(titulo)}</div>
              {lista.map((i) => (
                <button key={i.id} type="button" className="barra-item" title={i.rotulo} aria-label={i.rotulo} aria-current={aba === i.id ? "page" : undefined} onClick={() => { setBusca(""); ir(i.id); }}>
                  {i.icone}<span className="nome">{i.rotulo}</span>
                </button>
              ))}
            </div>
          ))}
          {!recolhida && children}
        </nav>
        {rodape && <div className="barra-pe">{rodape}</div>}
      </div>
      <div className="barra-trilho" role="group" aria-label={t("Atalhos")}>
        {atalhos.map((a) => <button key={a.rotulo} type="button" className="atalho" onClick={a.fazer}><i>{a.icone}</i>{a.rotulo}</button>)}
        <span className="vertical" aria-hidden="true">{atual?.rotulo}</span>
      </div>
    </div>
  );
}

/** Tablet começa recolhido; a escolha da pessoa fica guardada neste aparelho. */
export function useRecolhida(): [boolean, () => void] {
  const [v, setV] = useState(() => {
    try { const g = localStorage.getItem("suite.barra"); if (g) return g === "1"; return window.innerWidth < 1024; } catch { return false; }
  });
  return [v, () => setV((x) => { try { localStorage.setItem("suite.barra", x ? "0" : "1"); } catch { /* vale só agora */ } return !x; })];
}
