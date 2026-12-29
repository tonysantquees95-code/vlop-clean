import { useState } from "react";
import { Dialogo } from "../leitor/Dialogo";
import { useMotor } from "../estado";
import { useT } from "../i18n";

/** Pergunta se o Vlop Clean deve ser o gerenciador principal, no visual do app. */
export function PerguntaPrincipal({ aoFechar }: { aoFechar: () => void }) {
  const t = useT();
  const motor = useMotor();
  const [erro, setErro] = useState("");
  const responder = (usar: boolean) => {
    void motor.principal?.responder(usar).then(aoFechar).catch((e) => setErro(e instanceof Error ? e.message : t("Não consegui abrir a escolha do Android.")));
  };
  return (
    <Dialogo titulo={t("Usar o Vlop Clean como gerenciador principal?")} aoFechar={() => { if (erro) aoFechar(); else responder(false); }}>
      <p className="text-sm text-suave">{t('Quando um app pedir para abrir os downloads ou uma pasta, o Vlop Clean abre. Na próxima tela escolha o Vlop Clean e toque em "Sempre".')}</p>
      {erro && <p role="alert" className="mt-3 text-sm text-erro">{erro}</p>}
      <div className="mt-4 flex gap-2">
        <button onClick={() => (erro ? aoFechar() : responder(false))} className="min-h-11 flex-1 rounded-xl border border-borda text-sm">{t("Agora não")}</button>
        <button onClick={() => responder(true)} className="btn-primario min-h-11 flex-1 rounded-xl bg-neon text-sm font-extrabold text-fundo">{t("Sim, usar")}</button>
      </div>
    </Dialogo>
  );
}
