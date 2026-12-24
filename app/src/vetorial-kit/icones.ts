// Ícones da suíte: traço 2, cantos redondos, 24x24, cor do tema (currentColor).
// Regra do Toni: a engrenagem de Ajustes é uma engrenagem de verdade (8 dentes e furo no meio), nunca parecida com um sol.
export type Forma =
  | { t: "path"; d: string }
  | { t: "circle"; cx: number; cy: number; r: number }
  | { t: "rect"; x: number; y: number; width: number; height: number; rx: number };

export const ICONES = {
  engrenagem: [
    { t: "path", d: "M10.3 2.6h3.4l.5 2.4a7.5 7.5 0 0 1 1.9 1.1l2.3-.8 1.7 2.9-1.8 1.6a7.6 7.6 0 0 1 0 2.2l1.8 1.6-1.7 2.9-2.3-.8a7.5 7.5 0 0 1-1.9 1.1l-.5 2.4h-3.4l-.5-2.4a7.5 7.5 0 0 1-1.9-1.1l-2.3.8-1.7-2.9 1.8-1.6a7.6 7.6 0 0 1 0-2.2L3.9 8.2l1.7-2.9 2.3.8a7.5 7.5 0 0 1 1.9-1.1z" },
    { t: "circle", cx: 12, cy: 12, r: 3 },
  ],
  atualizar: [
    { t: "path", d: "M20 11a8 8 0 0 0-14.6-4.5L4 8" }, { t: "path", d: "M4 3v5h5" },
    { t: "path", d: "M4 13a8 8 0 0 0 14.6 4.5L20 16" }, { t: "path", d: "M20 21v-5h-5" },
  ],
  novidades: [
    { t: "path", d: "M12 3l1.9 4.6L18.5 9l-4.6 1.9L12 15.5l-1.9-4.6L5.5 9l4.6-1.4z" },
    { t: "path", d: "M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" },
  ],
  instalar: [
    { t: "rect", x: 6, y: 2, width: 12, height: 20, rx: 3 }, { t: "path", d: "M12 7v7" },
    { t: "path", d: "M9 11l3 3 3-3" }, { t: "path", d: "M10 18h4" },
  ],
  fechar: [{ t: "path", d: "M6 6l12 12M18 6L6 18" }],
  marcado: [{ t: "path", d: "M5 12.5l4.5 4.5L19 7.5" }],
} satisfies Record<string, Forma[]>;

const atributos = (f: Forma): string =>
  Object.entries(f).filter(([k]) => k !== "t").map(([k, v]) => `${k}="${String(v).replace(/[^\w .,-]/g, "")}"`).join(" ");

/** Só o miolo do SVG (formas), como texto. */
export const formasSvg = (nome: NomeIcone): string => ICONES[nome].map((f) => `<${f.t} ${atributos(f)}/>`).join("");

export type NomeIcone = keyof typeof ICONES;

/** SVG pronto para innerHTML (apps sem React). `rotulo` vazio = decorativo. */
export function svgIcone(nome: NomeIcone, tamanho = 22, rotulo = ""): string {
  const a11y = rotulo ? `role="img" aria-label="${rotulo.replace(/"/g, "&quot;")}"` : 'aria-hidden="true"';
  return `<svg ${a11y} width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${formasSvg(nome)}</svg>`;
}
