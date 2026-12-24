// Botão "Instalar" no alto à direita dos apps web: cria o atalho na tela inicial do celular ou do computador.
type Convite = Event & { prompt: () => Promise<void> };

let convite: Convite | null = null;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

/** Chame uma vez, o mais cedo possível (o navegador oferece o atalho uma vez só, às vezes antes da tela aparecer). */
export function prepararAtalho(): void {
  if (typeof window === "undefined" || (window as unknown as { __vkAtalho?: boolean }).__vkAtalho) return;
  (window as unknown as { __vkAtalho?: boolean }).__vkAtalho = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    convite = e as Convite;
    avisar();
  });
  window.addEventListener("appinstalled", () => {
    convite = null;
    avisar();
  });
}

export const aoMudarAtalho = (f: () => void) => {
  ouvintes.add(f);
  return () => void ouvintes.delete(f);
};

export function jaInstalado(): boolean {
  if (typeof window === "undefined") return true;
  const n = navigator as { standalone?: boolean };
  return n.standalone === true || matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: minimal-ui)").matches;
}

/** "aberto" = o navegador mostrou a janela dele; "ajuda" = mostre o passo a passo (iPhone ou navegador sem convite). */
export async function instalarAtalho(): Promise<"aberto" | "ajuda"> {
  if (!convite) return "ajuda";
  const c = convite;
  convite = null;
  await c.prompt();
  return "aberto";
}

export function textoAjudaAtalho(userAgent: string): string {
  return /iPhone|iPad|iPod/.test(userAgent)
    ? "No Safari, toque em Compartilhar (o quadrado com a seta) e depois em Adicionar à Tela de Início."
    : "No navegador, abra o menu ⋮ e toque em Instalar app ou Adicionar à tela inicial.";
}
