// Todo texto de tela tem inglês: varre as telas atrás de t("..."), tx("..."), tExato("...") e tf`...` e confere no dicionário.
// Também aponta texto em português escrito direto na tela (fora do t), para o inglês não voltar a ficar pela metade.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { definirIdioma, t, tExato, tf, traduzir } from "../src/idioma.ts";
import { TELAS } from "../src/idioma-telas.ts";

const ts = createRequire(import.meta.url)("typescript");
const RAIZ = fileURLToPath(new URL("../src", import.meta.url));
// a página web do PDF (pdfweb) e a de novidades têm textos próprios
const FORA = /^(pdfweb|vetorial-kit)[\\/]|^(idioma|idioma-telas|idioma-nativo|novidades)\.ts$|^pdfWebMain/;
const arquivos = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? arquivos(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []));

const chaves = new Map(), soltos = [], listas = new Map();
// nas listas prontas (ferramentas, temas, regras…) o texto é traduzido na hora de mostrar
const CAMPO_DE_TEXTO = /^(nome|rotulo|titulo|texto|dica|descricao|ideia)$/;
for (const a of arquivos(RAIZ)) {
  const nome = relative(RAIZ, a);
  if (FORA.test(nome)) continue;
  const sf = ts.createSourceFile(a, readFileSync(a, "utf8"), ts.ScriptTarget.Latest, true, a.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const guardar = (k) => { if (!chaves.has(k)) chaves.set(k, nome); };
  const textos = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) guardar(n.text);
    else if (ts.isConditionalExpression(n)) { textos(n.whenTrue); textos(n.whenFalse); }
    else if (ts.isParenthesizedExpression(n)) textos(n.expression);
    else if (ts.isBinaryExpression(n) && /^(\|\||\?\?)$/.test(n.operatorToken.getText())) { textos(n.left); textos(n.right); }
  };
  (function ver(n) {
    if (ts.isCallExpression(n) && /^(t|tx|tExato)$/.test(n.expression.getText()) && n.arguments[0]) textos(n.arguments[0]);
    if (ts.isTaggedTemplateExpression(n) && n.tag.getText() === "tf") {
      const m = n.template;
      guardar(ts.isNoSubstitutionTemplateLiteral(m) ? m.text : m.head.text + m.templateSpans.map((s, i) => `{${i}}${s.literal.text}`).join(""));
    }
    if (ts.isPropertyAssignment(n) && CAMPO_DE_TEXTO.test(n.name.getText()) && ts.isStringLiteral(n.initializer) && !/^ponte[\\/]|^(chipset|link)\.ts$/.test(nome) && !/^#|^[a-z]+\/[a-z]+$|^(JPG|PNG)$|\.zip$/.test(n.initializer.text)) listas.set(n.initializer.text, nome);
    if (ts.isJsxText(n) && /[A-Za-zÀ-ú]{4,}/.test(n.text)) soltos.push(`${nome}: ${n.text.trim()}`);
    if (ts.isJsxAttribute(n) && /^(aria-label|title|placeholder|alt|titulo|rotulo|dica)$/.test(n.name.getText()) && n.initializer && ts.isStringLiteral(n.initializer) && /[a-zà-ú]{3,}/i.test(n.initializer.text)) soltos.push(`${nome}: ${n.initializer.text}`);
    ts.forEachChild(n, ver);
  })(sf);
}
// nomes próprios e textos iguais nas duas línguas
const IGUAIS = new Set(["Vlop Clean", "Universal Tools", "Vetorial ID", "Vlop Clean PDF", "Vlop Clean Scanner", "Vetorial Tech", "RAM", "CPU", "GPU", "PDF", "GB", "XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-X", "Menu", "Original", "Internet", "pdf, docx", "Screenshots", "Prime", "Widgets", "Downloads", "Word", "Excel", "PowerPoint", "Super widget", "normal", "Normal", "English", "Português"]);

test("todo texto passado por t() ou tf tem inglês cadastrado", () => {
  const faltam = [...chaves].filter(([k]) => {
    if (!/[a-zà-ú]{2,}/i.test(k) || IGUAIS.has(k)) return false;
    const en = traduzir("en", k);
    return en === k && TELAS[k] === undefined ;
  }).map(([k, a]) => `${a}: ${k}`);
  assert.deepEqual(faltam, []);
});

test("as listas prontas (temas, regras, ferramentas, apresentação…) também têm inglês", () => {
  assert.deepEqual([...listas].filter(([k]) => /[a-zà-ú]{3,}/i.test(k) && !IGUAIS.has(k) && traduzir("en", k) === k && TELAS[k] === undefined).map(([k, a]) => `${a}: ${k}`), []);
});

test("nenhum texto fica escrito direto na tela", () => {
  // os widgets de exemplo (telas/Widgets) passam pelo t dentro de Anel e Linha
  assert.deepEqual(soltos.filter((s) => !s.startsWith(join("telas", "Widgets.tsx")) && !IGUAIS.has(s.slice(s.indexOf(": ") + 2))), []);
});

test("as frases com valores guardam os mesmos lugares ({0}, {1}…) no inglês", () => {
  const lugares = (s) => new Set([...s.matchAll(/\{\d\}/g)].map((m) => m[0]));
  for (const [pt, en] of Object.entries(TELAS)) for (const l of lugares(en)) assert.ok(lugares(pt).has(l), `${pt} → ${en}`);
});

test("tf monta a frase no idioma atual e tExato só troca o que conhece", () => {
  assert.equal(tf`Página ${3} de ${10}`, "Página 3 de 10");
  definirIdioma("en");
  assert.equal(tf`Página ${3} de ${10}`, "Page 3 of 10");
  assert.equal(t("Escolher pasta"), "Choose folder");
  assert.equal(tExato("Abrir contas de janeiro"), "Abrir contas de janeiro");
  definirIdioma("pt");
  assert.equal(tf`Página ${3} de ${10}`, "Página 3 de 10");
});

test("mensagens prontas do Android e do computador saem em inglês, com o valor no lugar", () => {
  const en = (x) => traduzir("en", x);
  assert.equal(en("Não consegui abrir o arquivo: acesso negado (os error 5)"), "I couldn't open the file: acesso negado (os error 5)");
  assert.equal(en("Falta espaço no disco: precisa de 4 GB e há 1 GB livres. Libere espaço ou escolha outro destino."), "Not enough disk space: 4 GB needed and 1 GB free. Free up space or choose another destination.");
  assert.equal(en("Última de 2026-11-05 (55 dias atrás)"), "Last one from 2026-11-05 (55 days ago)");
  assert.equal(en("Parece um arquivo .pdf, mas na verdade é um programa .exe (extensão dupla)."), "It looks like a .pdf file but is actually a .exe program (double extension).");
  assert.equal(en("Este app lê e envia SMS; pode desenhar por cima de outros apps, e veio de fora da loja oficial."), "This app reads and sends SMS; can draw over other apps, and came from outside the official store.");
  assert.equal(en("Este app faz algo novo."), "Este app faz algo novo.");
});
