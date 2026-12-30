// Ferramentas de PDF que precisam do navegador (desenhar a página numa tela e ler o texto): pdf.js. Carregado só quando alguém usa.
import { PDFDocument } from "@cantoo/pdf-lib";
import { abrirPdf } from "../leitor/pdf.ts";
import { imagensParaPdf } from "./editar.ts";
import type { Tarja } from "./tarjas.ts";

export interface Progresso { (feito: number, total: number): void }
export interface PaginaImagem { pagina: number; dados: Uint8Array; largura: number; altura: number }

const MAX_PIXELS = 12_000_000;

function canvasPara(w: number, h: number): HTMLCanvasElement { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function bytesDoCanvas(c: HTMLCanvasElement, tipo: "jpeg" | "png", qualidade: number): Promise<Uint8Array> {
  return new Promise((ok, falha) => c.toBlob((b) => (b ? b.arrayBuffer().then((a) => ok(new Uint8Array(a))) : falha(new Error(tx("Não consegui gerar a imagem.")))), `image/${tipo}`, qualidade));
}

/** Desenha as páginas pedidas (ou todas) como imagens. `escala` 1 = 72 ppp; 2 = 144 ppp. */
export async function paginasComoImagens(dados: Uint8Array, o: { escala?: number; formato?: "jpeg" | "png"; qualidade?: number; paginas?: number[]; senha?: string; progresso?: Progresso; pintar?: (ctx: CanvasRenderingContext2D, pagina: number, w: number, h: number) => void }): Promise<PaginaImagem[]> {
  const doc = await abrirPdf(dados, o.senha);
  try {
    const lista = o.paginas ?? Array.from({ length: doc.numPages }, (_, i) => i);
    const saida: PaginaImagem[] = [];
    for (let k = 0; k < lista.length; k++) {
      const pagina = await doc.getPage(lista[k] + 1);
      let escala = o.escala ?? 2;
      const base = pagina.getViewport({ scale: 1 });
      if (base.width * base.height * escala * escala > MAX_PIXELS) escala = Math.sqrt(MAX_PIXELS / (base.width * base.height));
      const vp = pagina.getViewport({ scale: escala });
      const c = canvasPara(Math.ceil(vp.width), Math.ceil(vp.height));
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      await pagina.render({ canvasContext: ctx, viewport: vp }).promise;
      o.pintar?.(ctx, lista[k], c.width, c.height);
      saida.push({ pagina: lista[k], dados: await bytesDoCanvas(c, o.formato ?? "jpeg", o.qualidade ?? 0.9), largura: c.width, altura: c.height });
      pagina.cleanup();
      o.progresso?.(k + 1, lista.length);
    }
    return saida;
  } finally { void doc.destroy(); }
}

/** Compressão forte: cada página vira uma imagem JPEG (o texto deixa de ser selecionável, mas o arquivo encolhe bastante). */
export async function comprimirForte(dados: Uint8Array, nivel: "media" | "alta", senha?: string, progresso?: Progresso): Promise<Uint8Array> {
  const escala = nivel === "alta" ? 1.0 : 1.5, qualidade = nivel === "alta" ? 0.5 : 0.7;
  const paginas = await paginasComoImagens(dados, { escala, formato: "jpeg", qualidade, senha, progresso });
  // a página volta ao tamanho original: pixels / escala = pontos
  const pdf = await imagensParaPdf(paginas.map((p) => ({ dados: p.dados, tipo: "jpg" as const })), { pagina: "imagem", margem: 0 });
  return reduzirPaginas(pdf, 1 / escala);
}

/**
 * Censurar: TODAS as páginas viram imagem, com as tarjas pintadas nos próprios pixels, num arquivo novo.
 * Nada do original (texto por baixo, imagens compartilhadas, links, metadados) é copiado.
 */
export async function censurar(dados: Uint8Array, tarjas: Tarja[], senha?: string, progresso?: Progresso): Promise<Uint8Array> {
  if (!tarjas.length) throw new Error(tx("Marque pelo menos uma tarja: arraste o dedo sobre o que quer esconder."));
  const escala = 2;
  const medidas: [number, number][] = [];
  const doc = await abrirPdf(dados, senha);
  try {
    for (let n = 1; n <= doc.numPages; n++) { const v = (await doc.getPage(n)).getViewport({ scale: 1 }); medidas.push([v.width, v.height]); }
  } finally { void doc.destroy(); }
  if (tarjas.some((t) => t.p > medidas.length)) throw new Error(tx("Há uma tarja em uma página que não existe. Limpe e marque de novo."));
  const paginas = await paginasComoImagens(dados, {
    escala, formato: "jpeg", qualidade: 0.88, senha, progresso,
    pintar: (ctx, pagina, w, h) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = "#000";
      for (const t of tarjas) if (t.p === pagina + 1) { const x = Math.floor(t.x * w), y = Math.floor(t.y * h); ctx.fillRect(x, y, Math.ceil((t.x + t.w) * w) - x, Math.ceil((t.y + t.h) * h) - y); }
    }
  });
  const saida = await PDFDocument.create();
  for (const p of paginas) {
    const [w, h] = medidas[p.pagina]!;
    saida.addPage([w, h]).drawImage(await saida.embedJpg(p.dados), { x: 0, y: 0, width: w, height: h });
  }
  return saida.save({ useObjectStreams: true });
}

async function reduzirPaginas(pdf: Uint8Array, fator: number): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdf);
  for (const p of doc.getPages()) { const { width, height } = p.getSize(); p.setSize(width * fator, height * fator); p.scaleContent(fator, fator); }
  return doc.save({ useObjectStreams: true });
}

import { agruparLinhas, type TextoDaPagina } from "./texto.ts";
import { estaEmBranco, proporcaoDeTinta } from "./branco.ts";
import { t as tx } from "../idioma.ts";
export type { LinhaDeTexto, TextoDaPagina } from "./texto.ts";

/** Lê o texto de cada página, já agrupado em linhas (de cima para baixo) e em pedaços (colunas). */
export async function lerTextoDasPaginas(dados: Uint8Array, senha?: string, progresso?: Progresso): Promise<TextoDaPagina[]> {
  const doc = await abrirPdf(dados, senha);
  try {
    const r: TextoDaPagina[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const pagina = await doc.getPage(n);
      const vista = pagina.getViewport({ scale: 1 });
      const conteudo = await pagina.getTextContent();
      const itens = conteudo.items.filter((i): i is typeof i & { str: string; transform: number[]; height: number; width: number } => "str" in i && i.str.length > 0).map((i) => ({ str: i.str, x: i.transform[4], y: i.transform[5], h: i.height || Math.abs(i.transform[3]), w: i.width || 0 }));
      r.push({ pagina: n - 1, largura: vista.width, altura: vista.height, linhas: agruparLinhas(itens) });
      pagina.cleanup();
      progresso?.(n, doc.numPages);
    }
    return r;
  } finally { void doc.destroy(); }
}

/** Deixa a imagem em JPEG ou PNG (o PDF só embute esses dois): WebP, GIF, BMP etc. passam por uma tela. */
export async function normalizarImagem(dados: Uint8Array): Promise<{ dados: Uint8Array; tipo: "jpg" | "png" }> {
  if (dados[0] === 0xff && dados[1] === 0xd8) return { dados, tipo: "jpg" };
  if (dados[0] === 0x89 && dados[1] === 0x50 && dados[2] === 0x4e && dados[3] === 0x47) return { dados, tipo: "png" };
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(new Blob([dados as BlobPart])); } catch { throw new Error(tx("Não consegui ler uma das imagens (formato sem suporte neste aparelho).")); }
  const c = canvasPara(bmp.width, bmp.height);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  return { dados: await bytesDoCanvas(c, "jpeg", 0.92), tipo: "jpg" };
}

export interface Miniaturas { total: number; desenhar(n: number, largura: number): Promise<{ url: string; proporcao: number }>; fechar(): void }

/** Abre o PDF para mostrar miniaturas das páginas, uma de cada vez (só as que aparecem na tela). */
export async function abrirMiniaturas(dados: Uint8Array, senha?: string): Promise<Miniaturas> {
  const doc = await abrirPdf(dados, senha);
  let fila: Promise<unknown> = Promise.resolve();
  const urls: string[] = [];
  let fechado = false;
  return {
    total: doc.numPages,
    desenhar(n, largura) {
      const feito = fila.then(async () => {
        if (fechado) throw new Error("fechado");
        const pagina = await doc.getPage(n);
        const base = pagina.getViewport({ scale: 1 });
        const escala = Math.min(3, Math.max(0.2, largura / base.width));
        const vp = pagina.getViewport({ scale: escala });
        const c = canvasPara(Math.ceil(vp.width), Math.ceil(vp.height));
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        await pagina.render({ canvasContext: ctx, viewport: vp }).promise;
        const bytes = await bytesDoCanvas(c, "jpeg", 0.75);
        pagina.cleanup();
        const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/jpeg" }));
        urls.push(url);
        return { url, proporcao: base.height / base.width };
      });
      fila = feito.catch(() => undefined);
      return feito;
    },
    fechar() { fechado = true; urls.forEach((u) => URL.revokeObjectURL(u)); void doc.destroy(); }
  };
}

/** Números (começando em 0) das páginas que não têm nada escrito ou desenhado. Cada página é desenhada pequena (cerca de 200 px de largura). */
export async function acharPaginasEmBranco(dados: Uint8Array, sensibilidade: string, senha?: string, progresso?: Progresso): Promise<number[]> {
  const doc = await abrirPdf(dados, senha);
  try {
    const brancas: number[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const pagina = await doc.getPage(n);
      const base = pagina.getViewport({ scale: 1 });
      const vp = pagina.getViewport({ scale: Math.min(2, Math.max(0.2, 220 / base.width)) });
      const c = canvasPara(Math.ceil(vp.width), Math.ceil(vp.height));
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      await pagina.render({ canvasContext: ctx, viewport: vp }).promise;
      const px = ctx.getImageData(0, 0, c.width, c.height);
      if (estaEmBranco(proporcaoDeTinta(px.data, c.width, c.height), sensibilidade)) brancas.push(n - 1);
      pagina.cleanup();
      progresso?.(n, doc.numPages);
    }
    return brancas;
  } finally { void doc.destroy(); }
}

/** Pixels da página em cinza (um byte por pixel, 0 = preto), para achar as retas das tabelas (pdf/layout.ts). */
export function cinzaDe(c: HTMLCanvasElement): Uint8Array {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  const r = new Uint8Array(c.width * c.height);
  for (let i = 0, j = 0; j < r.length; i += 4, j++) r[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  return r;
}

/** Pinta de branco as retas da tabela antes do OCR: com as bordas no meio, o leitor confunde linha com letra e erra as células. */
export function apagarRetas(c: HTMLCanvasElement, retas: { x0: number; y0: number; x1: number; y1: number }[], folga = 3): void {
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  for (const r of retas) ctx.fillRect(r.x0 - folga, r.y0 - folga, r.x1 - r.x0 + folga * 2 + 1, r.y1 - r.y0 + folga * 2 + 1);
}

export interface PaginasParaLer { total: number; obter(i: number): Promise<HTMLCanvasElement>; fechar(): void }

/** Abre o PDF para o OCR: cada página vira uma imagem (lado maior de até 1800 px), uma de cada vez. */
export async function abrirParaLeitura(dados: Uint8Array, senha?: string, ladoMaior = 1800): Promise<PaginasParaLer> {
  const doc = await abrirPdf(dados, senha);
  return {
    total: doc.numPages,
    async obter(i) {
      const pagina = await doc.getPage(i + 1);
      const base = pagina.getViewport({ scale: 1 });
      const vp = pagina.getViewport({ scale: Math.min(4, ladoMaior / Math.max(base.width, base.height)) });
      const c = canvasPara(Math.ceil(vp.width), Math.ceil(vp.height));
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      await pagina.render({ canvasContext: ctx, viewport: vp }).promise;
      pagina.cleanup();
      return c;
    },
    fechar() { void doc.destroy(); }
  };
}
