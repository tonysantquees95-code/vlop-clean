// Ler com layout: transforma o que o OCR leu de uma página escaneada (palavras com a caixa em pixels) em blocos na ordem certa
// de leitura, respeitando colunas de texto e tabelas. As tabelas com linhas desenhadas são achadas nos pixels da própria página.
// Lógica pura (sem DOM), testada em teste/layout.test.mjs. Tudo roda no aparelho.
import { agruparLinhas, blocosDe, mediana, tabelaDeLinhas, type BlocoDeTexto, type ItemDeTexto, type LinhaDeTexto } from "./texto.ts";

/** Uma palavra lida, com a caixa em pixels da imagem (y cresce para baixo). Igual a `Palavra` do scanner. */
export interface Caixa { t: string; x0: number; y0: number; x1: number; y1: number }
/** Reta achada na página. Horizontal: vai de x0 a x1 e ocupa as linhas de pixel y0 a y1 (papel torto desce uns pixels). Vertical: o contrário. */
export interface Reta { x0: number; y0: number; x1: number; y1: number }
const alturaDe = (r: Reta): number => (r.y0 + r.y1) / 2;
const ladoDe = (r: Reta): number => (r.x0 + r.x1) / 2;
export interface TabelaAchada { x0: number; y0: number; x1: number; y1: number; linhas: string[][]; desenhada: boolean }

const ESCURO = 150;

/** Junta trechos escuros de uma linha de pixels em segmentos, aceitando falhas pequenas (risco de caneta, impressão fraca). */
function trechosEscuros(ler: (i: number) => number, n: number, minimo: number, falha: number): [number, number][] {
  const r: [number, number][] = [];
  let ini = -1, ult = -1;
  for (let i = 0; i < n; i++) {
    if (ler(i) < ESCURO) { if (ini < 0) ini = i; ult = i; }
    else if (ini >= 0 && i - ult > falha) { if (ult - ini + 1 >= minimo) r.push([ini, ult]); ini = -1; }
  }
  if (ini >= 0 && ult - ini + 1 >= minimo) r.push([ini, ult]);
  return r;
}

/** Junta segmentos de linhas de pixels vizinhas (uma reta grossa ocupa várias linhas) numa reta só. */
function juntarSegmentos(segs: { p: number; a: number; b: number }[], tol: number): { p0: number; p1: number; a: number; b: number; soma: number }[] {
  const abertas: { p0: number; p1: number; a: number; b: number; soma: number }[] = [];
  for (const s of segs.sort((x, y) => x.p - y.p || x.a - y.a)) {
    const g = abertas.find((q) => s.p - q.p1 <= 2 && s.a <= q.b + tol && s.b >= q.a - tol);
    if (g) { g.p1 = s.p; g.a = Math.min(g.a, s.a); g.b = Math.max(g.b, s.b); g.soma += s.b - s.a + 1; } else abertas.push({ p0: s.p, p1: s.p, a: s.a, b: s.b, soma: s.b - s.a + 1 });
  }
  return abertas;
}
/** Espessura média da reta: em papel um pouco torto a reta desce alguns pixels, mas continua fina em cada ponto. */
const espessura = (g: { a: number; b: number; soma: number }): number => g.soma / Math.max(1, g.b - g.a + 1);

/**
 * Acha as retas desenhadas na página (bordas de tabela). `cinza` = um byte por pixel (0 preto, 255 branco), linha a linha.
 * Retas finas e compridas: horizontais com pelo menos 6% da largura, verticais com pelo menos 2,5% da altura. Texto não passa,
 * porque letras não formam um traço escuro contínuo tão comprido e são grossas demais na direção contrária.
 */
export function acharRetas(cinza: Uint8Array, w: number, h: number): { horizontais: Reta[]; verticais: Reta[] } {
  const minH = Math.max(30, Math.round(w * 0.06)), minV = Math.max(20, Math.round(h * 0.025));
  const espessuraMax = Math.max(4, Math.round(Math.min(w, h) * 0.006));
  const sh: { p: number; a: number; b: number }[] = [];
  for (let y = 0; y < h; y++) for (const [a, b] of trechosEscuros((x) => cinza[y * w + x], w, minH, 2)) sh.push({ p: y, a, b });
  const sv: { p: number; a: number; b: number }[] = [];
  for (let x = 0; x < w; x++) for (const [a, b] of trechosEscuros((y) => cinza[y * w + x], h, minV, 2)) sv.push({ p: x, a, b });
  const horizontais = juntarSegmentos(sh, 3).filter((g) => espessura(g) <= espessuraMax && g.p1 - g.p0 <= Math.max(espessuraMax * 3, (g.b - g.a) * 0.03)).map((g) => ({ x0: g.a, x1: g.b, y0: g.p0, y1: g.p1 }));
  const verticais = juntarSegmentos(sv, 3).filter((g) => espessura(g) <= espessuraMax && g.p1 - g.p0 <= Math.max(espessuraMax * 3, (g.b - g.a) * 0.03)).map((g) => ({ y0: g.a, y1: g.b, x0: g.p0, x1: g.p1 }));
  return { horizontais, verticais };
}

/** Valores próximos viram um só (as bordas de uma tabela escaneada não ficam no mesmo pixel exato). */
function agruparValores(v: number[], tol: number): number[] {
  const s = [...v].sort((a, b) => a - b), r: number[][] = [];
  for (const x of s) { const g = r[r.length - 1]; if (g && x - g[g.length - 1] <= tol) g.push(x); else r.push([x]); }
  return r.map((g) => g.reduce((a, b) => a + b, 0) / g.length);
}

const centro = (c: Caixa): [number, number] => [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2];
const dentro = (c: Caixa, r: { x0: number; y0: number; x1: number; y1: number }, folga = 0): boolean => { const [x, y] = centro(c); return x >= r.x0 - folga && x <= r.x1 + folga && y >= r.y0 - folga && y <= r.y1 + folga; };

/** Texto de um grupo de palavras na ordem de leitura (linhas de cima para baixo, palavras da esquerda para a direita). */
function textoDe(palavras: Caixa[]): string {
  const h = mediana(palavras.map((p) => p.y1 - p.y0)) || 10;
  const linhas: Caixa[][] = [];
  for (const p of [...palavras].sort((a, b) => centro(a)[1] - centro(b)[1])) {
    const l = linhas.find((q) => Math.abs(centro(q[0])[1] - centro(p)[1]) <= h * 0.5);
    if (l) l.push(p); else linhas.push([p]);
  }
  return linhas.map((l) => l.sort((a, b) => a.x0 - b.x0).map((p) => p.t).join(" ")).join(" ").replace(/\s+/g, " ").trim();
}

/**
 * Tabelas da página. Desenhadas: retas horizontais e verticais que se cruzam formam a grade, e cada palavra cai na célula do seu centro.
 * Listradas (só retas horizontais, uma por linha da tabela): as linhas vêm das retas e as colunas, do alinhamento do texto.
 */
export function acharTabelas(retas: { horizontais: Reta[]; verticais: Reta[] }, palavras: Caixa[], w: number, h: number): TabelaAchada[] {
  const tol = Math.max(6, Math.round(Math.min(w, h) * 0.006));
  const hs = retas.horizontais, vs = retas.verticais;
  const cruza = (a: Reta, b: Reta): boolean => ladoDe(b) >= a.x0 - tol && ladoDe(b) <= a.x1 + tol && alturaDe(a) >= b.y0 - tol && alturaDe(a) <= b.y1 + tol;
  // grupos de retas que se tocam (union-find simples)
  const pai = [...hs.map((_, i) => i), ...vs.map((_, i) => hs.length + i)];
  const raiz = (i: number): number => (pai[i] === i ? i : (pai[i] = raiz(pai[i])));
  hs.forEach((a, i) => vs.forEach((b, j) => { if (cruza(a, b)) pai[raiz(i)] = raiz(hs.length + j); }));
  const grupos = new Map<number, { h: Reta[]; v: Reta[] }>();
  pai.forEach((_, i) => { const r = raiz(i); const g = grupos.get(r) ?? { h: [], v: [] }; if (i < hs.length) g.h.push(hs[i]); else g.v.push(vs[i - hs.length]); grupos.set(r, g); });
  const tabelas: TabelaAchada[] = [];
  const usadas = new Set<Reta>();
  for (const g of grupos.values()) {
    if (g.h.length < 2 || g.v.length < 2) continue;
    const ys = agruparValores(g.h.map(alturaDe), tol), xs = agruparValores(g.v.map(ladoDe), tol);
    if (ys.length < 2 || xs.length < 2) continue;
    const caixa = { x0: xs[0], x1: xs[xs.length - 1], y0: ys[0], y1: ys[ys.length - 1] };
    if (caixa.x1 - caixa.x0 < w * 0.12 || caixa.y1 - caixa.y0 < h * 0.02) continue;
    const linhas: string[][] = ys.slice(1).map(() => xs.slice(1).map(() => ""));
    const porCelula = new Map<string, Caixa[]>();
    for (const p of palavras) {
      if (!dentro(p, caixa)) continue;
      const [cx, cy] = centro(p);
      const l = ys.findIndex((y, k) => k + 1 < ys.length && cy >= y && cy < ys[k + 1]), c = xs.findIndex((x, k) => k + 1 < xs.length && cx >= x && cx < xs[k + 1]);
      if (l < 0 || c < 0) continue;
      const k = `${l},${c}`; porCelula.set(k, [...(porCelula.get(k) ?? []), p]);
    }
    for (const [k, ps] of porCelula) { const [l, c] = k.split(",").map(Number); linhas[l][c] = textoDe(ps); }
    const limpas = linhas.filter((l) => l.some((c) => c));
    // tira colunas que ficaram vazias em todas as linhas (borda dupla, margem desenhada)
    const ncol = limpas[0]?.length ?? 0;
    const cheias = Array.from({ length: ncol }, (_, c) => limpas.some((l) => l[c]));
    const final = limpas.map((l) => l.filter((_, c) => cheias[c]));
    if (final.length >= 1 && (final[0]?.length ?? 0) >= 1 && final.length * (final[0]?.length ?? 0) >= 2) {
      tabelas.push({ ...caixa, linhas: final, desenhada: true });
      g.h.forEach((r) => usadas.add(r));
    }
  }
  // listradas: 3 ou mais retas horizontais soltas, quase da mesma largura, empilhadas
  const soltas = hs.filter((r) => !usadas.has(r) && !tabelas.some((t) => alturaDe(r) >= t.y0 - tol && alturaDe(r) <= t.y1 + tol)).sort((a, b) => alturaDe(a) - alturaDe(b));
  const hTexto = mediana(palavras.map((p) => p.y1 - p.y0)) || 20;
  let pilha: Reta[] = [];
  const fechar = () => {
    if (pilha.length >= 3) {
      const caixa = { x0: Math.min(...pilha.map((r) => r.x0)), x1: Math.max(...pilha.map((r) => r.x1)), y0: alturaDe(pilha[0]), y1: alturaDe(pilha[pilha.length - 1]) };
      const ps = palavras.filter((p) => dentro(p, caixa));
      const itens = linhasDePalavras(ps, h);
      const linhas = tabelaDeLinhas(itens);
      if (linhas.length >= 2 && (linhas[0]?.length ?? 0) >= 2) tabelas.push({ ...caixa, linhas, desenhada: false });
    }
    pilha = [];
  };
  for (const r of soltas) {
    const ant = pilha[pilha.length - 1];
    const parecida = ant && Math.abs(r.x0 - ant.x0) <= w * 0.04 && Math.abs(r.x1 - ant.x1) <= w * 0.04 && alturaDe(r) - alturaDe(ant) <= hTexto * 4;
    if (ant && !parecida) fechar();
    pilha.push(r);
  }
  fechar();
  return tabelas.sort((a, b) => a.y0 - b.y0);
}

/** Palavras (pixels, y para baixo) viram as linhas do texto do PDF (pontos, y para cima), para reaproveitar o mesmo organizador. */
export function linhasDePalavras(palavras: Caixa[], alturaDaImagem: number): LinhaDeTexto[] {
  // no papel escaneado o espaço entre palavras é mais largo que no PDF digital: palavras da mesma frase (vão até 0,8 da altura) viram um pedaço só
  const h = mediana(palavras.map((p) => p.y1 - p.y0)) || 10;
  const linhas: Caixa[][] = [];
  for (const p of [...palavras].sort((a, b) => centro(a)[1] - centro(b)[1] || a.x0 - b.x0)) {
    const l = linhas.find((q) => Math.abs(centro(q[0])[1] - centro(p)[1]) <= h * 0.45);
    if (l) l.push(p); else linhas.push([p]);
  }
  const itens: ItemDeTexto[] = [];
  for (const l of linhas) {
    // a altura de cada palavra muda com as letras (p, g e d descem ou sobem): a linha inteira usa a altura da maior, que é o tamanho da letra
    const topo = Math.min(...l.map((p) => p.y0)), base = Math.max(...l.map((p) => p.y1));
    const item = (p: Caixa): ItemDeTexto => ({ str: p.t, x: p.x0, y: alturaDaImagem - base, h: base - topo, w: p.x1 - p.x0 });
    let atual: Caixa | null = null;
    for (const p of l.sort((a, b) => a.x0 - b.x0)) {
      if (atual && p.x0 - atual.x1 <= Math.max(h, (base - topo) * 0.7) * 0.8) atual = { t: `${atual.t} ${p.t}`, x0: atual.x0, y0: Math.min(atual.y0, p.y0), x1: Math.max(atual.x1, p.x1), y1: Math.max(atual.y1, p.y1) };
      else { if (atual) itens.push(item(atual)); atual = p; }
    }
    if (atual) itens.push(item(atual));
  }
  return agruparLinhas(itens);
}

type Peca = { tipo: "palavra"; c: Caixa } | { tipo: "tabela"; c: Caixa; tabela: TabelaAchada };
type Folha = { tipo: "texto"; palavras: Caixa[] } | { tipo: "tabela"; tabela: TabelaAchada };

/** Maior vão vazio (sem nenhuma caixa) entre `ini` e `fim` numa direção. Devolve o meio do vão e o tamanho. */
function maiorVao(caixas: Caixa[], eixo: "x" | "y", ini: number, fim: number): { meio: number; tam: number } | null {
  const faixas = caixas.map((c) => (eixo === "x" ? [c.x0, c.x1] : [c.y0, c.y1])).sort((a, b) => a[0] - b[0]);
  let melhor: { meio: number; tam: number } | null = null, alcance = ini;
  let primeira = true;
  for (const [a, b] of faixas) {
    if (!primeira && a - alcance > (melhor?.tam ?? 0)) melhor = { meio: (a + alcance) / 2, tam: a - alcance };
    alcance = Math.max(alcance, b); primeira = false;
  }
  void fim;
  return melhor;
}

/** Um lado do corte tem cara de coluna de texto corrido (linhas compridas com várias palavras), não de pedaço de tabela ou lista. */
function pareceColuna(ps: Caixa[], larguraDaPagina: number, alturaDaImagem: number): boolean {
  const linhas = linhasDePalavras(ps, alturaDaImagem);
  if (linhas.length < 3) return false;
  const larg = linhas.map((l) => l.partes[l.partes.length - 1].fim - l.partes[0].x);
  const palavras = linhas.map((l) => l.texto.split(" ").length);
  return mediana(larg) >= larguraDaPagina * 0.18 && mediana(palavras) >= 3;
}

/**
 * Corte em X e Y: divide a página pelos vãos vazios até sobrar pedaços de leitura contínua. Coluna só é separada quando os dois lados
 * parecem texto corrido; assim um formulário "Nome .... Valor" não vira duas colunas. Vãos horizontais maiores são cortados primeiro.
 */
function cortar(pecas: Peca[], w: number, hImg: number, hTexto: number, nivel = 0): Folha[] {
  const tabelas = pecas.filter((p): p is Extract<Peca, { tipo: "tabela" }> => p.tipo === "tabela");
  const palavras = pecas.filter((p) => p.tipo === "palavra").map((p) => p.c);
  if (!pecas.length) return [];
  if (nivel > 12) return [{ tipo: "texto", palavras }];
  const caixas = pecas.map((p) => p.c);
  const x0 = Math.min(...caixas.map((c) => c.x0)), x1 = Math.max(...caixas.map((c) => c.x1));
  const y0 = Math.min(...caixas.map((c) => c.y0)), y1 = Math.max(...caixas.map((c) => c.y1));
  if (tabelas.length === 1 && pecas.length === 1) return [{ tipo: "tabela", tabela: tabelas[0].tabela }];
  // 1º: coluna que atravessa o pedaço inteiro
  const vx = maiorVao(caixas, "x", x0, x1);
  if (vx && vx.tam >= Math.max(hTexto * 1.2, w * 0.015)) {
    const esq = pecas.filter((p) => (p.c.x0 + p.c.x1) / 2 < vx.meio), dir = pecas.filter((p) => (p.c.x0 + p.c.x1) / 2 >= vx.meio);
    const soTexto = (ps: Peca[]) => ps.filter((p) => p.tipo === "palavra").map((p) => p.c);
    const comTabela = esq.some((p) => p.tipo === "tabela") || dir.some((p) => p.tipo === "tabela");
    if (esq.length && dir.length && (comTabela || (pareceColuna(soTexto(esq), w, hImg) && pareceColuna(soTexto(dir), w, hImg))))
      return [...cortar(esq, w, hImg, hTexto, nivel + 1), ...cortar(dir, w, hImg, hTexto, nivel + 1)];
  }
  // 2º: vão horizontal (entre título e colunas, antes e depois de tabela)
  const vy = maiorVao(caixas, "y", y0, y1);
  if (vy && (vy.tam >= hTexto * 1.1 || tabelas.length)) {
    const cima = pecas.filter((p) => (p.c.y0 + p.c.y1) / 2 < vy.meio), baixo = pecas.filter((p) => (p.c.y0 + p.c.y1) / 2 >= vy.meio);
    if (cima.length && baixo.length) {
      // só vale cortar aqui se isso ajuda: separa tabela, ou um dos lados vira colunas
      const ajuda = tabelas.length > 0 || temColunas(cima, w, hImg, hTexto) || temColunas(baixo, w, hImg, hTexto);
      if (ajuda) return [...cortar(cima, w, hImg, hTexto, nivel + 1), ...cortar(baixo, w, hImg, hTexto, nivel + 1)];
    }
  }
  return [{ tipo: "texto", palavras }];
}

function temColunas(pecas: Peca[], w: number, hImg: number, hTexto: number): boolean {
  const caixas = pecas.map((p) => p.c);
  if (caixas.length < 6) return false;
  const vx = maiorVao(caixas, "x", Math.min(...caixas.map((c) => c.x0)), Math.max(...caixas.map((c) => c.x1)));
  if (vx && vx.tam >= Math.max(hTexto * 1.2, w * 0.015)) {
    const esq = caixas.filter((c) => (c.x0 + c.x1) / 2 < vx.meio), dir = caixas.filter((c) => (c.x0 + c.x1) / 2 >= vx.meio);
    if (pareceColuna(esq, w, hImg) && pareceColuna(dir, w, hImg)) return true;
  }
  const vy = maiorVao(caixas, "y", Math.min(...caixas.map((c) => c.y0)), Math.max(...caixas.map((c) => c.y1)));
  if (!vy || vy.tam < hTexto * 1.1) return false;
  const cima = pecas.filter((p) => (p.c.y0 + p.c.y1) / 2 < vy.meio), baixo = pecas.filter((p) => (p.c.y0 + p.c.y1) / 2 >= vy.meio);
  return (cima.length < pecas.length && temColunas(cima, w, hImg, hTexto)) || (baixo.length < pecas.length && temColunas(baixo, w, hImg, hTexto));
}

export interface PaginaLida { palavras: Caixa[]; largura: number; altura: number; tabelas: TabelaAchada[] }
export interface LayoutDaPagina { blocos: BlocoDeTexto[]; tabelas: TabelaAchada[]; colunas: number }

/** Página escaneada → blocos (títulos, parágrafos, listas e tabelas) na ordem de leitura, coluna por coluna. */
export function layoutDaPagina(p: PaginaLida): LayoutDaPagina {
  const fora = p.palavras.filter((c) => !p.tabelas.some((t) => dentro(c, t, 2)));
  const hTexto = mediana(p.palavras.map((c) => c.y1 - c.y0)) || 20;
  const pecas: Peca[] = [
    ...fora.map((c): Peca => ({ tipo: "palavra", c })),
    ...p.tabelas.map((t): Peca => ({ tipo: "tabela", c: { t: "", x0: t.x0, y0: t.y0, x1: t.x1, y1: t.y1 }, tabela: t }))
  ];
  const folhas = cortar(pecas, p.largura, p.altura, hTexto);
  // a altura de letra "normal" é a da página toda: assim um título sozinho num pedaço continua sendo título
  const base = mediana(linhasDePalavras(fora, p.altura).map((l) => l.altura)) || hTexto;
  const blocos: BlocoDeTexto[] = [];
  let colunas = 1, inicios: number[] = [];
  for (const f of folhas) {
    if (f.tipo === "tabela") { blocos.push({ tipo: "tabela", nivel: 0, texto: "", linhas: f.tabela.linhas, paginaNova: false }); continue; }
    if (!f.palavras.length) continue;
    inicios.push(Math.min(...f.palavras.map((c) => c.x0)));
    const linhas = linhasDePalavras(f.palavras, p.altura);
    for (const b of blocosDe([{ pagina: 0, largura: p.largura, altura: p.altura, linhas }], { base, entreLinhas: 2.2 })) blocos.push({ ...b, paginaNova: false });
  }
  inicios = agruparValores(inicios, p.largura * 0.08);
  colunas = Math.max(1, Math.min(4, inicios.length));
  return { blocos, tabelas: p.tabelas, colunas };
}
