// Guarda pequena no aparelho (localStorage), que não quebra quando o armazenamento está bloqueado.
export interface Guarda {
  ler(chave: string): string | null;
  gravar(chave: string, valor: string): void;
}

export const guardaLocal: Guarda = {
  ler(chave) {
    try {
      return globalThis.localStorage?.getItem(chave) ?? null;
    } catch {
      return null;
    }
  },
  gravar(chave, valor) {
    try {
      globalThis.localStorage?.setItem(chave, valor);
    } catch {
      /* sem armazenamento: mostra de novo na próxima vez */
    }
  },
};

/** Guarda em memória, para testes. */
export function guardaEmMemoria(inicial: Record<string, string> = {}): Guarda {
  const m = new Map(Object.entries(inicial));
  return { ler: (c) => (m.has(c) ? (m.get(c) as string) : null), gravar: (c, v) => void m.set(c, v) };
}
