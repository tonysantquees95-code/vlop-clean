// "Verificar tudo": roda as conferências que este aparelho tem e junta num resultado só.
// Regra de honestidade: nunca diz "tudo certo" se alguma parte não foi conferida, e não é antivírus.
import type { Achado, EstadoProtecao, ResultadoVerificacao } from "./ponte";
import { t, tf } from "./idioma.ts";

export interface ItemDeProtecao { rotulo: string; ok: boolean | null; detalhe: string; config: string | null }

/** Android já manda os itens prontos; no Windows eles são montados a partir do Defender e do firewall. */
export function itensDeProtecao(e: EstadoProtecao | null): ItemDeProtecao[] {
  if (!e?.suportado) return [];
  return e.itens ?? [
    { rotulo: t("Antivírus (Microsoft Defender)"), ok: e.antivirus_ligado, detalhe: "", config: null },
    { rotulo: t("Proteção em tempo real"), ok: e.tempo_real_ligado, detalhe: "", config: null },
    ...e.firewall.map(([n, l]) => ({ rotulo: tf`Firewall · perfil ${n}`, ok: l, detalhe: "", config: null })),
    ...(e.assinaturas_dias != null ? [{ rotulo: t("Definições de vírus"), ok: e.assinaturas_dias <= 7, detalhe: e.assinaturas_dias === 0 ? t("atualizadas hoje") : tf`${e.assinaturas_dias} dia(s) de atraso`, config: null }] : []),
  ];
}

export type IdDaParte = "aparelho" | "apps" | "apks" | "arquivos" | "hosts";
export interface Parte {
  id: IdDaParte; nome: string;
  estado: "ok" | "atencao" | "falhou";
  /** quantas coisas merecem ser olhadas */
  pontos: number;
  texto: string;
}

const s = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export const falhou = (id: IdDaParte, nome: string, motivo: string): Parte => ({ id, nome, estado: "falhou", pontos: 0, texto: motivo });

export function parteDoAparelho(e: EstadoProtecao): Parte {
  const nome = t("Proteção do aparelho");
  const itens = itensDeProtecao(e);
  const ruins = itens.filter((i) => i.ok === false);
  const lidos = itens.filter((i) => i.ok != null).length;
  if (!lidos) return falhou("aparelho", nome, e.nota || t("Não consegui ler a proteção deste aparelho."));
  // sem resposta, mas com tela para conferir (opcionais como a VPN não têm): a pessoa precisa olhar
  const duvidas = itens.filter((i) => i.ok == null && i.config);
  if (ruins.length) return { id: "aparelho", nome, estado: "atencao", pontos: ruins.length, texto: ruins.map((i) => tf`Ajustar “${t(i.rotulo)}”${i.detalhe ? tf` (agora: ${t(i.detalhe).replace(/\.$/, "")})` : ""}`).join(" · ") };
  // Windows: um item principal sem leitura deixa a parte incompleta
  const semLeitura = !e.itens && (e.antivirus_ligado == null || e.tempo_real_ligado == null || !e.firewall.length);
  if (semLeitura) return falhou("aparelho", nome, e.nota || t("Parte da proteção do Windows não pôde ser lida."));
  return { id: "aparelho", nome, estado: "ok", pontos: 0, texto: `${s(lidos, t("item em ordem"), t("itens em ordem"))}${duvidas.length ? tf` · confira você mesmo: ${duvidas.map((i) => t(i.rotulo)).join(", ")}` : ""}` };
}

/** Os de nível "baixo" (ex.: app instalado fora da loja) são informação, não problema. */
export function parteDeAchados(id: "apps" | "apks" | "arquivos", r: ResultadoVerificacao): Parte {
  const [nome, um, varios] = id === "apps" ? [t("Apps instalados"), "app", "apps"] : id === "apks" ? [t("APKs baixados"), "APK", "APKs"] : [t("Arquivos nas pastas"), t("arquivo"), t("arquivos")];
  const importantes = r.achados.filter((a: Achado) => a.nivel !== "baixo").length;
  const outros = r.achados.length - importantes;
  const olhados = `${s(r.analisados, tf`${um} analisado`, tf`${varios} analisados`)}`;
  const extra = outros ? tf` · ${outros} de baixo risco nos detalhes` : "";
  return importantes
    ? { id, nome: nome!, estado: "atencao", pontos: importantes, texto: tf`${olhados} · ${importantes} para conferir${extra}` }
    : { id, nome: nome!, estado: "ok", pontos: 0, texto: tf`${olhados} · nada para conferir${extra}` };
}

export function parteDosHosts(linhas: string[], nome = t("Arquivo hosts do Windows")): Parte {
  return linhas.length
    ? { id: "hosts", nome, estado: "atencao", pontos: 1, texto: s(linhas.length, t("redirecionamento para conferir"), t("redirecionamentos para conferir")) }
    : { id: "hosts", nome, estado: "ok", pontos: 0, texto: t("Nenhum redirecionamento estranho") };
}

export interface Resumo { tom: "ok" | "aviso" | "erro"; titulo: string; texto: string }

export function resumir(partes: Parte[]): Resumo {
  const pontos = partes.reduce((n, p) => n + p.pontos, 0);
  const falhas = partes.filter((p) => p.estado === "falhou").length;
  const pendente = falhas ? ` ${s(falhas, t("parte não foi conferida"), t("partes não foram conferidas"))}.` : "";
  if (pontos) return { tom: "erro", titulo: s(pontos, t("ponto para conferir"), t("pontos para conferir")), texto: tf`Veja abaixo onde estão.${pendente}` };
  if (!partes.length || falhas === partes.length) return { tom: "aviso", titulo: t("Não consegui verificar"), texto: t("Nenhuma parte pôde ser conferida.") };
  if (falhas) return { tom: "aviso", titulo: t("Verificação incompleta"), texto: tf`Nada apontado no que foi conferido, mas ainda falta:${pendente}` };
  return { tom: "ok", titulo: t("Tudo certo no que foi conferido"), texto: t("Nenhum ponto para ajustar.") };
}
