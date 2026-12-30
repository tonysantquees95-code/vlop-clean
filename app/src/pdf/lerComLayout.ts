// Ler com layout: junta as páginas já organizadas (layout.ts) num Word e numa planilha. Lógica pura, testada em teste/layout.test.mjs.
import { linhasDePalavras, type Caixa, type LayoutDaPagina } from "./layout.ts";
import { tabelaDeLinhas, type BlocoDeTexto } from "./texto.ts";
import { t as tx, tf } from "../idioma.ts";

export interface PaginaOrganizada extends LayoutDaPagina { pagina: number; palavras?: Caixa[]; altura?: number }
export interface FolhaLida { nome: string; linhas: string[][] }

/** Todas as páginas em sequência, cada página nova começando numa página nova do Word. */
export function blocosDoLayout(paginas: PaginaOrganizada[]): BlocoDeTexto[] {
  const r: BlocoDeTexto[] = [];
  paginas.forEach((p, i) => p.blocos.forEach((b, k) => r.push({ ...b, paginaNova: i > 0 && k === 0 })));
  return r;
}

/** Uma aba por tabela achada. Se o documento não tem tabela nenhuma, cada página vira uma aba com o texto em colunas. */
export function folhasDoLayout(paginas: PaginaOrganizada[]): FolhaLida[] {
  const folhas: FolhaLida[] = [];
  for (const p of paginas) p.tabelas.forEach((t, i) => folhas.push({ nome: p.tabelas.length === 1 && i === 0 ? tf`Página ${p.pagina + 1} - Tabela 1` : tf`Página ${p.pagina + 1} - Tabela ${i + 1}`, linhas: t.linhas }));
  if (folhas.length) return folhas;
  for (const p of paginas) {
    if (!p.palavras?.length || !p.altura) continue;
    const linhas = tabelaDeLinhas(linhasDePalavras(p.palavras, p.altura));
    if (linhas.length) folhas.push({ nome: tf`Página ${p.pagina + 1}`, linhas });
  }
  return folhas;
}

/** Frase curta do que foi achado, para a tela de Pronto. */
export function resumoDoLayout(paginas: PaginaOrganizada[]): string {
  const tabelas = paginas.reduce((s, p) => s + p.tabelas.length, 0);
  const comColunas = paginas.filter((p) => p.colunas > 1).length;
  const partes = [`${paginas.length} ${paginas.length === 1 ? tx("página lida") : tx("páginas lidas")}`];
  partes.push(tabelas ? `${tabelas} ${tabelas === 1 ? tx("tabela achada") : tx("tabelas achadas")}` : tx("nenhuma tabela desenhada achada"));
  if (comColunas) partes.push(`${comColunas} ${comColunas === 1 ? tx("página em colunas") : tx("páginas em colunas")}`);
  return partes.join(", ") + tx(". Confira os números antes de usar: a leitura de texto pode errar em papel apagado ou torto.");
}
