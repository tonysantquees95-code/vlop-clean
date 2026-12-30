import { useState } from "react";
import { useMotor } from "../estado";
import { SITE_DA_CONTA, SERVIDOR, verificar, type Sessao } from "../conta";
import { Aviso, Botao, Cartao } from "../ui";
import { useT, tf } from "../i18n";

/** Conta do Vetorial ID: quem é, qual plano e atalhos para gerenciar tudo no site. */
export function MinhaConta({ sessao, aoAtualizar, aoSair }: { sessao: Sessao; aoAtualizar: (s: Sessao) => void; aoSair: () => void }) {
  const t = useT();
  const motor = useMotor();
  const [msg, setMsg] = useState("");
  const l = sessao.licenca;
  const inicial = (sessao.nome || sessao.email || "V").trim().charAt(0).toUpperCase();
  const estado = l.plano === "dono" ? t("Conta do dono: acesso total, sem limites.")
    : l.emTeste ? `${t("Teste grátis: faltam")} ${l.diasDeTesteRestantes ?? 0} ${t("dia(s).")}`
    : l.acesso ? `${t("Assinatura ativa")}${l.diasPagosRestantes ? ` · ${t("faltam")} ${l.diasPagosRestantes} ${t("dia(s) pagos")}` : ""}.`
    : t("Sem plano ativo.");

  async function atualizar() {
    setMsg("");
    try { aoAtualizar({ ...sessao, licenca: await verificar(sessao.token) }); setMsg(t("Dados atualizados.")); } catch (e) { setMsg(e instanceof Error ? e.message : t("Não consegui atualizar.")); }
  }

  return (
    <div className="space-y-4">
      <Cartao>
        <div className="flex items-center gap-4">
          <div className="grid size-16 flex-none place-items-center rounded-full bg-neon/15 text-2xl font-semibold text-neon brilho">{inicial}</div>
          <div className="min-w-0"><div className="truncate text-lg font-semibold">{sessao.nome || t("Minha conta")}</div><div className="truncate text-sm text-suave">{sessao.email}</div><div className="mt-1 text-xs text-neon">Vetorial ID</div></div>
        </div>
      </Cartao>

      <Cartao titulo={t("Seu plano")}>
        <p className="text-sm">{estado}</p>
        <ul className="mt-2 space-y-1 text-sm text-suave">
          <li>{tf`Mayvis AI: ${t(l.acesso ? "liberada" : "bloqueada")}`}</li>
          <li>{tf`Vlop Clean: ${t(l.apps?.vindex === false ? "não incluído no seu plano" : l.acesso ? "liberado" : "bloqueado")}`}</li>
          <li>{tf`RoyalHub: ${t(l.apps?.vortex === false ? "não incluído no seu plano" : l.acesso ? "liberado" : "bloqueado")}`}</li>
          <li>{tf`Vyntenial: ${t(l.apps?.vyntem === false ? "não incluído no seu plano" : l.acesso ? "liberado" : "bloqueado")}`}</li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <Botao variante="primario" onClick={() => void motor.abrirLink(SITE_DA_CONTA)}>{t("Gerenciar conta e assinatura")}</Botao>
          <Botao onClick={() => void atualizar()}>{t("Atualizar dados")}</Botao>
          <Botao onClick={() => void motor.abrirLink(`${SERVIDOR}/id`)}>{t("Abrir o Vetorial ID")}</Botao>
        </div>
        <p className="mt-2 text-xs text-suave">{t("No site você troca o nome, vê os aparelhos conectados e assina ou muda de plano.")}</p>
      </Cartao>

      {msg && <Aviso tom="ok">{msg}</Aviso>}
      <Botao variante="perigo" onClick={aoSair}>{t("Sair deste aparelho")}</Botao>

      <Cartao titulo={t("Apagar minha conta")}>
        <p className="text-sm text-suave">{t("Apaga o Vetorial ID e os dados dele em todos os apps da Vetorial Tech. Não tem como desfazer. A confirmação é feita no site, com a sua senha.")}</p>
        <div className="mt-3"><Botao onClick={() => void motor.abrirLink(`${SITE_DA_CONTA}#apagar`)}>{t("Abrir a página para apagar")}</Botao></div>
      </Cartao>
    </div>
  );
}
