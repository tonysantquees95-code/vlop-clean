import { useMotor } from "../estado";
import { SERVIDOR } from "../conta";
import { BUILD } from "../atualizacao";
import { Botao } from "../ui";
import { t } from "../i18n";

/** Feedback, relato de erro e pesquisa rápida: a página do servidor aberta aqui dentro, com o app, a versão e a plataforma. */
export function FeedbackDoApp({ aoFechar }: { aoFechar: () => void }) {
  const motor = useMotor();
  const endereco = `${SERVIDOR}/feedback?app=vindex&v=${BUILD > 0 ? `1.${BUILD}` : ""}&p=${motor.plataforma === "android" ? "android" : motor.sistema === "linux" ? "linux" : "windows"}`;
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-fundo">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-5 py-3">
        <span className="text-sm font-semibold tracking-wide text-suave">{t("FEEDBACK · Vlop Clean")}</span>
        <Botao onClick={aoFechar}>{t("Fechar")}</Botao>
      </div>
      <iframe title={t("Feedback e relato de erro")} src={endereco} className="mx-auto min-h-0 w-full max-w-2xl flex-1 border-0 bg-[#070a1c]" />
    </div>
  );
}
