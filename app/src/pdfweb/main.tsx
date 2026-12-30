import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PdfWeb } from "./PdfWeb";
import { assinar, idiomaAtual, t } from "../idioma";
import "./web.css";

idiomaAtual(); // aceita ?lang=en (e guarda a escolha) antes da primeira tela

// No site (vetorial.tech/pdf/) vale o visual claro da Mayvis AI; dentro dos apps o PDFácil continua como era.
// No site (/pdf/): claro ou escuro, a mesma escolha do resto do vetorial.tech (chave "vt-tema"); sem escolha, segue o aparelho.
if (import.meta.env.BASE_URL === "/pdf/") {
  const R = document.documentElement, CH = "vt-tema", mq = matchMedia("(prefers-color-scheme: dark)");
  const escolha = () => { try { const v = localStorage.getItem(CH); return v === "claro" || v === "escuro" ? v : ""; } catch { return ""; } };
  const botao = document.createElement("button");
  const aplicar = () => {
    const escuro = (escolha() || (mq.matches ? "escuro" : "claro")) === "escuro";
    if (escuro) delete R.dataset.visual; else R.dataset.visual = "site";
    R.style.colorScheme = escuro ? "dark" : "light";
    botao.setAttribute("aria-label", escuro ? t("Trocar para o modo claro") : t("Trocar para o modo escuro"));
    botao.title = escuro ? t("Modo claro") : t("Modo escuro");
    botao.textContent = escuro ? "☀" : "☾";
  };
  botao.type = "button";
  botao.style.cssText = "position:fixed;z-index:60;top:calc(10px + env(safe-area-inset-top));right:calc(10px + env(safe-area-inset-right));width:44px;height:44px;border-radius:50%;font-size:22px;line-height:1;border:1px solid var(--color-borda);background:var(--color-painel);color:var(--color-texto);cursor:pointer";
  botao.onclick = () => { const escuro = R.dataset.visual !== "site"; try { localStorage.setItem(CH, escuro ? "claro" : "escuro"); } catch { /* sem armazenamento */ } aplicar(); };
  document.body.appendChild(botao);
  aplicar();
  mq.addEventListener("change", () => { if (!escolha()) aplicar(); });
  window.addEventListener("storage", (e) => { if (e.key === CH) aplicar(); });
  assinar(aplicar); // trocar o idioma no seletor também traduz este botão
}

createRoot(document.getElementById("raiz")!).render(<StrictMode><PdfWeb /></StrictMode>);

// Instalável e funciona sem internet depois da primeira visita.
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => { void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined); });
}
