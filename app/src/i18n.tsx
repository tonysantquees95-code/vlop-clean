// Hooks e seletor do idioma (o dicionário e a escolha guardada ficam em idioma.ts).
import { useSyncExternalStore } from "react";
import { assinar, definirIdioma, formatoLocal, idiomaAtual, t, tExato, tf, traduzir, type Lang } from "./idioma";

export { definirIdioma, formatoLocal, idiomaAtual, t, tExato, tf, traduzir, type Lang };

/** Idioma atual, reagindo à troca no seletor (a tela inteira troca sem recarregar). */
export function useIdioma(): Lang {
  return useSyncExternalStore(assinar, idiomaAtual);
}

/** t('Ajustes') → 'Settings' em inglês, 'Ajustes' em português. */
export function useT(): (pt: string) => string {
  const lang = useIdioma();
  return (pt: string) => traduzir(lang, pt);
}

/** Seletor Português/English (o mesmo nos Ajustes, na apresentação e no login). */
export function SeletorDeIdioma({ className = "" }: { className?: string }) {
  const lang = useIdioma();
  const opcao = (id: Lang, rotulo: string) => (
    <button key={id} type="button" aria-pressed={lang === id} onClick={() => definirIdioma(id)}
      className={`min-h-10 rounded-full px-4 text-sm transition ${lang === id ? "bg-neon/15 font-semibold text-neon" : "text-suave hover:text-texto"}`}>{rotulo}</button>
  );
  return (
    <div role="group" aria-label={t("Idioma")} className={`inline-flex gap-1 rounded-full border border-borda p-1 ${className}`}>
      {opcao("pt", "Português")}{opcao("en", "English")}
    </div>
  );
}

