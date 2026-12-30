import { useMemo } from "react";
import { useMotor } from "./estado";
import type { InfoVersao } from "./atualizacao";
import { AvisoAtualizacao, type MotorDeAtualizacao } from "./vetorial-kit/react.tsx";
import { t } from "./i18n";

/**
 * Atualização no padrão da suíte (vetorial-kit): avisa da versão nova, mostra a barra do download e deixa a pessoa escolher a hora de instalar.
 * `baixarSozinho`: começa a baixar assim que aparece (ajuste "Atualizar sozinho"); a instalação continua sendo escolha da pessoa.
 */
export function AtualizacaoAviso({ nova, baixarSozinho, aoSemSuporte }: { nova: InfoVersao; baixarSozinho: boolean; aoSemSuporte: () => void }) {
  const motor = useMotor();
  const adaptado = useMemo<MotorDeAtualizacao>(() => ({
    podeAtualizar: motor.recursos.atualizaSozinho,
    baixar: (url, sha256, tamanho) => motor.baixarAtualizacao(url, sha256, tamanho),
    progresso: async () => {
      const p = await motor.progressoAtualizacao();
      return { estado: p.estado === "parada" ? "baixando" : p.estado, feitos: p.feitos, total: p.total, erro: p.erro };
    },
    instalar: () => motor.instalarBaixada(),
    avisoInstalar: motor.plataforma === "android" ? t("O Android vai pedir a sua confirmação.") : t("O Vlop Clean fecha, atualiza e abre de novo sozinho."),
  }), [motor]);
  return <div className="mb-3"><AvisoAtualizacao app="Vlop Clean" nova={nova} motor={adaptado} baixarSozinho={baixarSozinho} aoSemSuporte={aoSemSuporte} /></div>;
}
