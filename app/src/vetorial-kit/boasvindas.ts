// Guia de boas-vindas (onboarding): aparece na primeira abertura, explica o app em poucos passos
// e pede as permissões logo no início, dizendo para que serve cada uma.
import { guardaLocal, type Guarda } from "./armazenamento.ts";

export interface PassoGuia {
  titulo: string;
  texto: string;
  /** permissão pedida neste passo (opcional): o botão do passo chama `pedir` */
  permissao?: { nome: string; porque: string; pedir: () => Promise<boolean> | boolean };
}

/**
 * `versao` sobe quando o guia muda de verdade (ex.: função nova importante): quem já viu a versão antiga vê de novo.
 */
export function registroDoGuia(chave: string, versao = 1, guarda: Guarda = guardaLocal) {
  const visto = () => Number(guarda.ler(chave) ?? 0);
  return {
    precisaMostrar: () => !(visto() >= versao),
    concluir: () => guarda.gravar(chave, String(versao)),
  };
}

/** Guia aceitável: de 2 a 5 passos, títulos curtos (até 40 letras) e textos de até 180. */
export function conferirGuia(passos: Pick<PassoGuia, "titulo" | "texto">[]): string[] {
  const e: string[] = [];
  if (passos.length < 2 || passos.length > 5) e.push("o guia precisa de 2 a 5 passos");
  passos.forEach((p, i) => {
    if (!p.titulo.trim() || p.titulo.length > 40) e.push(`título do passo ${i + 1} vazio ou longo`);
    if (!p.texto.trim() || p.texto.length > 180) e.push(`texto do passo ${i + 1} vazio ou longo`);
  });
  return e;
}
