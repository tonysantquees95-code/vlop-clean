// Teste que vai junto para o app: falha se a cópia do vetorial-kit foi editada à mão.
// Copie para <app>/teste/vetorial-kit.test.mjs e ajuste PASTA.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const PASTA = new URL(process.env.VK_PASTA ?? "../src/vetorial-kit/", import.meta.url).pathname;
const arquivos = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? arquivos(p) : [p]; }).filter((p) => !p.endsWith("kit.json")).sort();

test("a cópia do vetorial-kit não foi editada à mão (mude no repositório vetorial-kit e leve de novo)", () => {
  const info = JSON.parse(readFileSync(join(PASTA, "kit.json"), "utf8"));
  const h = createHash("sha256");
  for (const p of arquivos(PASTA)) { h.update(relative(PASTA, p)); h.update("\0"); h.update(readFileSync(p)); h.update("\0"); }
  assert.equal(h.digest("hex"), info.sha256);
});
