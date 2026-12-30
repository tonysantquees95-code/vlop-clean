import { useRef, useState } from "react";
import { Aviso, Botao, Cartao } from "../ui";
import { lerSenhasDoChrome, planejarImportacao, type Plano } from "./importar.ts";
import type { Item } from "./cripto";
import { t, tf } from "../i18n";

/** Tela de importação: explica como exportar, mostra o que vai entrar (sem mostrar senhas) e só grava depois da confirmação. */
export function ImportarDoChrome({ itens, ocupado, aoImportar, aoEscolherArquivo, aoVoltar }: {
  itens: Item[]; ocupado: boolean; aoImportar: (novos: Item[]) => Promise<string>; aoEscolherArquivo: () => void; aoVoltar: () => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [plano, setPlano] = useState<(Plano & { semSenha: number }) | null>(null);
  const [erro, setErro] = useState("");
  const [feitas, setFeitas] = useState<number | null>(null);

  async function ler(arquivo: File | undefined) {
    if (!arquivo) return;
    setErro(""); setPlano(null);
    try {
      const l = lerSenhasDoChrome(await arquivo.text());
      setPlano({ ...planejarImportacao(itens, l.senhas), semSenha: l.semSenha });
    } catch (e) { setErro(e instanceof Error ? e.message : t("Não consegui ler o arquivo.")); }
  }
  async function confirmar() {
    if (!plano) return;
    setErro("");
    const falha = await aoImportar(plano.novos);
    if (falha) setErro(falha);
    else { setFeitas(plano.novos.length); setPlano(null); }
  }
  const s = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

  return (
    <div className="mx-auto max-w-md space-y-3">
      <Cartao titulo={t("Importar senhas do Chrome")} acao={<button className="min-h-10 px-3 text-sm text-neon" onClick={aoVoltar}>{t("Voltar")}</button>}>
        {feitas !== null ? (
          <div className="space-y-3">
            <Aviso tom="ok">{tf`${s(feitas, t("senha importada"), t("senhas importadas"))} para o cofre.`}</Aviso>
            <Aviso>{t("Agora")}{" "}<b>{t("apague o arquivo exportado")}</b>{" "}{t("(costuma ficar em Downloads, com o nome “Senhas do Google Chrome.csv” ou “Google Passwords.csv”) e esvazie a lixeira. Ele guarda todas as senhas sem proteção.")}</Aviso>
            <Botao variante="primario" className="w-full" onClick={aoVoltar}>{t("Pronto")}</Botao>
          </div>
        ) : (
          <div className="space-y-3">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-suave">
              <li>{t("No Chrome, abra o menu")}{" "}<b className="text-texto">{t("⋮ › Senhas")}</b>{" "}{t("(Gerenciador de senhas do Google).")}</li>
              <li>{t("Em")}{" "}<b className="text-texto">{t("Configurações")}</b>{t(", toque em")}{" "}<b className="text-texto">{t("Exportar senhas")}</b>{" "}{t("e salve o arquivo.")}</li>
              <li>{t("Volte aqui e escolha esse arquivo. Se o cofre trancar, é só abrir e escolher de novo.")}</li>
            </ol>
            <input ref={entrada} type="file" accept=".csv,text/csv,text/comma-separated-values" className="hidden" aria-label={t("Arquivo de senhas do Chrome")} onChange={(e) => { void ler(e.target.files?.[0]); e.target.value = ""; }} />
            <Botao variante={plano ? "suave" : "primario"} className="w-full" disabled={ocupado} onClick={() => { aoEscolherArquivo(); entrada.current?.click(); }}>{plano ? t("Escolher outro arquivo…") : t("Escolher o arquivo CSV…")}</Botao>
            {plano && (
              <div className="space-y-2">
                <ul className="space-y-1 rounded-xl border border-borda p-3 text-sm">
                  <li><b className="text-neon">{s(plano.novos.length, t("senha nova"), t("senhas novas"))}</b></li>
                  {plano.repetidas > 0 && <li className="text-suave">{s(plano.repetidas, t("já está no cofre e será pulada"), t("já estão no cofre e serão puladas"))}</li>}
                  {plano.senhaDiferente > 0 && <li className="text-aviso">{tf`${s(plano.senhaDiferente, t("login já existe com outra senha: entra"), t("logins já existem com outra senha: entram"))} separado, sem trocar o que você tem`}</li>}
                  {plano.semSenha > 0 && <li className="text-suave">{s(plano.semSenha, t("linha sem senha ignorada"), t("linhas sem senha ignoradas"))}</li>}
                </ul>
                {plano.novos.length > 0 && (
                  <ul aria-label={t("Senhas que vão entrar")} className="rolagem max-h-48 space-y-1 overflow-y-auto rounded-xl bg-black/20 p-2 text-xs">
                    {plano.novos.slice(0, 100).map((i) => <li key={i.id} className="flex justify-between gap-2"><span className="min-w-0 truncate">{i.titulo}</span><span className="min-w-0 truncate text-suave">{i.usuario}</span></li>)}
                    {plano.novos.length > 100 && <li className="text-suave">{tf`…e mais ${plano.novos.length - 100}`}</li>}
                  </ul>
                )}
                <Botao variante="primario" className="w-full" disabled={ocupado || !plano.novos.length} onClick={() => void confirmar()}>{ocupado ? t("Importando…") : plano.novos.length ? tf`Importar ${s(plano.novos.length, "senha", "senhas")}` : t("Nada novo para importar")}</Botao>
              </div>
            )}
            {erro && <Aviso tom="erro">{erro}</Aviso>}
            <p className="text-xs text-suave">{t("O arquivo é lido só aqui no aparelho. O que sobe para a nuvem já vai cifrado, como o resto do cofre.")}</p>
          </div>
        )}
      </Cartao>
    </div>
  );
}
