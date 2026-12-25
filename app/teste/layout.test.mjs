import test from "node:test";
import assert from "node:assert/strict";
import { acharRetas, acharTabelas, layoutDaPagina } from "../src/pdf/layout.ts";
import { folhasDoLayout, blocosDoLayout } from "../src/pdf/lerComLayout.ts";

// página branca com retas desenhadas
function pagina(w, h) { return { w, h, px: new Uint8Array(w * h).fill(255) }; }
function retaH(p, y, x0, x1, esp = 2) { for (let k = 0; k < esp; k++) for (let x = x0; x <= x1; x++) p.px[(y + k) * p.w + x] = 20; }
function retaV(p, x, y0, y1, esp = 2) { for (let k = 0; k < esp; k++) for (let y = y0; y <= y1; y++) p.px[y * p.w + x + k] = 20; }
// palavra com caixa: largura ~ 12 px por letra, altura 20
const pal = (t, x, y) => ({ t, x0: x, y0: y, x1: x + t.length * 12, y1: y + 20 });
// letras borradas não podem virar reta: um bloco preto de "texto" grosso e curto
function borrao(p, x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) p.px[j * p.w + i] = 30; }

test("layout: acha a grade desenhada e põe cada palavra na sua célula", () => {
  const p = pagina(1000, 1400);
  // tabela 3 linhas x 3 colunas: x 100, 400, 700, 900; y 200, 260, 320, 380
  for (const y of [200, 260, 320, 380]) retaH(p, y, 100, 900);
  for (const x of [100, 400, 700, 900]) retaV(p, x, 200, 381);
  borrao(p, 120, 500, 40, 22); // texto fora da tabela
  const retas = acharRetas(p.px, p.w, p.h);
  assert.equal(retas.horizontais.length, 4);
  assert.equal(retas.verticais.length, 4);
  const palavras = [pal("Produto", 120, 220), pal("Qtd", 420, 220), pal("Preço", 720, 220),
    pal("Arroz", 120, 280), pal("tipo", 200, 280), pal("1", 420, 280), pal("12,50", 720, 280),
    pal("Feijão", 120, 340), pal("3", 420, 340), pal("8,90", 720, 340)];
  const t = acharTabelas(retas, palavras, p.w, p.h);
  assert.equal(t.length, 1);
  assert.ok(t[0].desenhada);
  assert.deepEqual(t[0].linhas, [["Produto", "Qtd", "Preço"], ["Arroz tipo", "1", "12,50"], ["Feijão", "3", "8,90"]]);
});

test("layout: tabela só com retas horizontais (listrada) usa o alinhamento para as colunas", () => {
  const p = pagina(1000, 1400);
  for (const y of [200, 250, 300, 350]) retaH(p, y, 100, 900, 1);
  const retas = acharRetas(p.px, p.w, p.h);
  assert.equal(retas.verticais.length, 0);
  const palavras = [pal("Nome", 120, 215), pal("Cidade", 600, 215), pal("Ana", 120, 265), pal("Porto", 600, 265), pal("Alegre", 672, 265), pal("Bruno", 120, 315), pal("Canoas", 600, 315)];
  const t = acharTabelas(retas, palavras, p.w, p.h);
  assert.equal(t.length, 1);
  assert.equal(t[0].desenhada, false);
  assert.deepEqual(t[0].linhas, [["Nome", "Cidade"], ["Ana", "Porto Alegre"], ["Bruno", "Canoas"]]);
});

test("layout: texto não vira reta", () => {
  const p = pagina(800, 1000);
  for (let i = 0; i < 12; i++) borrao(p, 50 + i * 55, 100, 45, 22);
  const r = acharRetas(p.px, p.w, p.h);
  assert.equal(r.horizontais.length, 0);
  assert.equal(r.verticais.length, 0);
});

// coluna de texto corrido: `n` linhas de 4 palavras a partir de (x, y)
function coluna(prefixo, x, y, n) {
  const r = [];
  for (let l = 0; l < n; l++) {
    let cx = x;
    for (let k = 0; k < 4; k++) { const t = `${prefixo}${l}${"abcd"[k]}xx`; r.push(pal(t, cx, y + l * 30)); cx += t.length * 12 + 10; }
  }
  return r;
}

test("layout: duas colunas são lidas uma inteira e depois a outra, com o título antes", () => {
  const titulo = [pal("RELATÓRIO", 300, 60), pal("ANUAL", 450, 60)].map((c) => ({ ...c, y1: c.y0 + 40 }));
  const esq = coluna("e", 60, 150, 6), dir = coluna("d", 560, 150, 6);
  const r = layoutDaPagina({ palavras: [...titulo, ...dir, ...esq], largura: 1000, altura: 1400, tabelas: [] });
  assert.equal(r.colunas, 2);
  assert.equal(r.blocos[0].tipo, "titulo");
  const texto = r.blocos.map((b) => b.texto).join(" | ");
  const ultimoEsq = texto.indexOf("e5d"), primeiroDir = texto.indexOf("d0a");
  assert.ok(ultimoEsq > 0 && primeiroDir > ultimoEsq, texto);
});

test("layout: lista 'Nome ... Valor' não é partida em duas colunas", () => {
  const ps = [];
  for (let l = 0; l < 5; l++) { ps.push(pal(`Item${l}`, 60, 100 + l * 30)); ps.push(pal(`R$${l}0,00`, 800, 100 + l * 30)); }
  const r = layoutDaPagina({ palavras: ps, largura: 1000, altura: 1400, tabelas: [] });
  assert.equal(r.colunas, 1);
  assert.match(r.blocos.map((b) => b.tipo === "tabela" ? b.linhas.flat().join(" ") : b.texto).join(" "), /Item0 R\$00,00/);
});

test("layout: a tabela entra no lugar certo entre os parágrafos, e vira aba da planilha", () => {
  const p = pagina(1000, 1400);
  for (const y of [400, 460, 520]) retaH(p, y, 100, 900);
  for (const x of [100, 500, 900]) retaV(p, x, 400, 521);
  const antes = coluna("a", 100, 200, 3), depois = coluna("z", 100, 700, 3);
  const cel = [pal("Mês", 120, 420), pal("Total", 520, 420), pal("Janeiro", 120, 480), pal("1.234,56", 520, 480)];
  const palavras = [...antes, ...cel, ...depois];
  const tabelas = acharTabelas(acharRetas(p.px, p.w, p.h), palavras, p.w, p.h);
  const lida = { palavras, largura: p.w, altura: p.h, tabelas };
  const r = layoutDaPagina(lida);
  const tipos = r.blocos.map((b) => b.tipo);
  const it = tipos.indexOf("tabela");
  assert.ok(it > 0 && it < tipos.length - 1, tipos.join(","));
  const folhas = folhasDoLayout([{ pagina: 0, ...r }]);
  assert.equal(folhas.length, 1);
  assert.equal(folhas[0].nome, "Página 1 - Tabela 1");
  assert.deepEqual(folhas[0].linhas, [["Mês", "Total"], ["Janeiro", "1.234,56"]]);
  const blocos = blocosDoLayout([{ pagina: 0, ...r }, { pagina: 1, ...r }]);
  assert.equal(blocos.filter((b) => b.paginaNova).length, 1);
});

test("layout: sem tabela, a planilha cai no texto em colunas da página", () => {
  const ps = [];
  for (let l = 0; l < 4; l++) { ps.push(pal(`Nome${l}`, 60, 100 + l * 30)); ps.push(pal(`${l}5`, 500, 100 + l * 30)); }
  const r = layoutDaPagina({ palavras: ps, largura: 1000, altura: 1400, tabelas: [] });
  const folhas = folhasDoLayout([{ pagina: 2, ...r, palavras: ps, altura: 1400 }]);
  assert.equal(folhas[0].nome, "Página 3");
  assert.deepEqual(folhas[0].linhas[0], ["Nome0", "05"]);
});
