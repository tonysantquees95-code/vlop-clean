import { lazy, Suspense, useMemo } from "react";
import { useMotor } from "../estado";
import { LogoPdf } from "../pdf/LogoPdf";
import { saidaNavegador, type SaidaPdf } from "../pdf/saida";
import { useT } from "../i18n";

const Scanner = lazy(() => import("../scanner/Scanner").then((m) => ({ default: m.Scanner })));
const Ferramentas = lazy(() => import("../pdf/GradeDeFerramentas").then((m) => ({ default: m.FerramentasPdf })));

/** Aba "PDF" do Vlop Clean: as ferramentas do Vlop Clean PDF (juntar, dividir, comprimir, converter...) dentro do app. */
export function PdfTela() {
  const t = useT();
  const motor = useMotor();
  const saida = useMemo<SaidaPdf>(() => {
    const d = motor.documentos;
    if (!d) return saidaNavegador;
    return { salvar: (dados, nome) => d.salvarCopia(dados, nome), compartilhar: d.compartilhar ? (dados, nome, mime) => d.compartilhar!(dados, nome, mime) : undefined };
  }, [motor]);
  return (
    <Suspense fallback={<p className="text-sm text-suave">{t("Abrindo as ferramentas…")}</p>}>
      <Ferramentas saida={saida} cabeca={
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <LogoPdf tam={44} />
            <div><h1 className="text-xl font-extrabold">Vlop Clean PDF</h1><p className="text-sm text-suave">{t("Escanear, juntar, dividir, comprimir e converter PDFs, no seu aparelho.")}</p></div>
          </div>
          <Scanner saida={saida} />
          <h2 className="pt-2 text-lg font-extrabold">{t("Ferramentas de PDF")}</h2>
        </div>
      } />
    </Suspense>
  );
}
