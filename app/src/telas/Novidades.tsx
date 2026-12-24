import { marcarVisto, ultimoId, type Novidade } from "../novidades";
import { BUILD } from "../atualizacao";
import { TelaNovidades } from "../vetorial-kit/react.tsx";

/** "O que há de novo": aparece depois que a pessoa atualiza o app (tela comum do vetorial-kit). */
export function Novidades({ itens, aoFechar }: { itens: Novidade[]; aoFechar: () => void }) {
  return <TelaNovidades itens={itens} versao={BUILD > 0 ? `Vlop Clean 1.${BUILD}` : undefined} aoFechar={() => { marcarVisto(ultimoId()); aoFechar(); }} />;
}
