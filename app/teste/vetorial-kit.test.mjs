// Teste que vai junto para o app: falha se a cópia do vetorial-kit foi editada à mão.
// Copie para <app>/teste/vetorial-kit.test.mjs e ajuste PASTA.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

// fileURLToPath (não .pathname): no Windows o .pathname vira "/D:/..." e o arquivo não é achado
const PASTA = fileURLToPath(new URL(process.env.VK_PASTA ?? "../src/vetorial-kit/", import.meta.url));
const arquivos = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? arquivos(p) : [p]; }).filter((p) => !p.endsWith("kit.json"));

test("a cópia do vetorial-kit não foi editada à mão (mude no repositório vetorial-kit e leve de novo)", () => {
  const info = JSON.parse(readFileSync(join(PASTA, "kit.json"), "utf8"));
  const h = createHash("sha256");
  // caminho sempre com "/" e quebra de linha sempre LF: o Windows do GitHub baixa com "\\" e CRLF, e a conta tem de dar igual ao Linux
  const rel = (p) => relative(PASTA, p).split(sep).join("/");
  for (const p of arquivos(PASTA).sort((a, b) => (rel(a) < rel(b) ? -1 : rel(a) > rel(b) ? 1 : 0))) { h.update(rel(p)); h.update("\0"); h.update(Buffer.from(readFileSync(p, "latin1").replace(/\r\n/g, "\n"), "latin1")); h.update("\0"); }
  assert.equal(h.digest("hex"), info.sha256);
});
