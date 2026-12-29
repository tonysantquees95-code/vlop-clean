import test from "node:test";
import assert from "node:assert/strict";
import { traduzir } from "../src/idioma.ts";

test("português é o padrão: devolve o texto como está", () => {
  assert.equal(traduzir("pt", "Ajustes"), "Ajustes");
  assert.equal(traduzir("pt", "Juntar PDF"), "Juntar PDF");
});

test("inglês traduz navegação, ajustes, login e ferramentas", () => {
  assert.equal(traduzir("en", "Ajustes"), "Settings");
  assert.equal(traduzir("en", "Painel"), "Dashboard");
  assert.equal(traduzir("en", "Entrar"), "Sign in");
  assert.equal(traduzir("en", "Senha"), "Password");
  assert.equal(traduzir("en", "Juntar PDF"), "Merge PDF");
  assert.equal(traduzir("en", "Cancelar"), "Cancel");
  assert.equal(traduzir("en", "Voltar"), "Back");
});

test("sem tradução cadastrada, cai para o português (nunca quebra)", () => {
  assert.equal(traduzir("en", "Texto que ninguém traduziu ainda"), "Texto que ninguém traduziu ainda");
});

test("frases com número ou nome no meio também traduzem", () => {
  assert.equal(traduzir("en", "Página 3 de 10"), "Page 3 of 10");
  assert.equal(traduzir("en", "O disco C: está ficando cheio."), "Disk C: is getting full.");
  assert.equal(traduzir("en", "Trabalhando… 2 de 5"), "Working… 2 of 5");
  assert.equal(traduzir("en", "Prévia: nada foi apagado ainda"), "Preview: nothing has been deleted yet");
  assert.equal(traduzir("en", "Ver arquivos que serão apagados (42)"), "See files that will be deleted (42)");
  assert.equal(traduzir("en", "Mostrar mais (restam 7)"), "Show more (7 left)");
});
