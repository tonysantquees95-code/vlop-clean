import { useState, type FormEvent } from "react";
import { ErroConta, SITE_DA_CONTA, type Aparelho, type ErroDeLimite, type Sessao, entrar } from "../conta";
import { Aviso, Botao, Cartao } from "../ui";
import { SeletorDeIdioma, useT } from "../i18n";

const campo = "min-h-11 w-full rounded-xl border border-borda bg-black/20 px-3 text-[15px]";

/** Login com o Vetorial ID, a mesma conta da Mayvis AI. Mostra o limite de aparelhos do servidor e deixa trocar. */
export function Conta({ aparelho, aoEntrar }: { aparelho: Aparelho; aoEntrar: (s: Sessao) => void }) {
  const t = useT();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [limite, setLimite] = useState<ErroDeLimite | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function enviar(extra: { encerrar?: string; remover?: string } = {}) {
    setOcupado(true); setErro("");
    try {
      aoEntrar(await entrar(email.trim(), senha, aparelho, extra));
      setLimite(null);
    } catch (e) {
      if (e instanceof ErroConta && e.limite) setLimite(e.limite);
      else setErro(e instanceof Error ? e.message : t("Não deu certo."));
    }
    setOcupado(false);
  }
  const aoEnviar = (ev: FormEvent) => { ev.preventDefault(); void enviar(); };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-4 py-8">
      <div className="text-center"><img src={`${import.meta.env.BASE_URL}vindex.png`} alt="" width={72} height={72} className="mx-auto size-[72px] rounded-2xl brilho" /><h1 className="mt-3 text-2xl font-semibold">Vlop Clean</h1><p className="text-xs uppercase tracking-[0.2em] text-neon">Universal Tools</p><p className="text-sm text-suave">{t("Entre com o seu Vetorial ID, o mesmo da Mayvis AI.")}</p></div>
      {limite ? (
        <Cartao titulo={t(limite.tipo === "sessoes" ? "Limite de aparelhos ao mesmo tempo" : "Limite de aparelhos vinculados")}>
          <p className="mb-3 text-sm text-suave">{t(limite.tipo === "sessoes" ? "Encerre uma sessão para entrar neste aparelho." : "Remova um aparelho para vincular este.")}</p>
          <div className="space-y-2">{limite.itens.map((i) => <Botao key={i.id} className="w-full justify-between" disabled={ocupado} onClick={() => void enviar(limite.tipo === "sessoes" ? { encerrar: i.id } : { remover: i.id })}><span>{i.titulo}</span><span className="text-xs text-suave">{t(limite.tipo === "sessoes" ? "encerrar" : "remover")}</span></Botao>)}<Botao className="w-full" onClick={() => setLimite(null)}>{t("Cancelar")}</Botao></div>
        </Cartao>
      ) : (
        <Cartao>
          <form onSubmit={aoEnviar} className="space-y-3" aria-label={t("Entrar")}>
            <label className="block text-sm"><span className="text-suave">{t("E-mail do Vetorial ID")}</span><input className={campo} type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            <div className="block text-sm"><label htmlFor="vetorial-id-senha" className="text-suave">{t("Senha")}</label><div className="flex gap-2"><input id="vetorial-id-senha" className={`${campo} min-w-0 flex-1`} type={mostrarSenha ? "text" : "password"} autoComplete="current-password" placeholder={t("Sua senha do Vetorial ID")} value={senha} onChange={(e) => setSenha(e.target.value)} required /><button type="button" aria-pressed={mostrarSenha} className="min-h-11 shrink-0 rounded-xl border border-borda bg-black/20 px-3 text-sm" onClick={() => setMostrarSenha((v) => !v)}>{t(mostrarSenha ? "Ocultar" : "Mostrar")}</button></div></div>
            {erro && <Aviso tom="erro">{erro}</Aviso>}
            <Botao type="submit" variante="primario" className="w-full" disabled={ocupado}>{t(ocupado ? "Entrando…" : "Entrar")}</Botao>
          </form>
        </Cartao>
      )}
      <p className="text-center text-xs text-suave">{t("Não tem conta? Crie na Mayvis AI ou")} <a className="underline" href={SITE_DA_CONTA} target="_blank" rel="noopener noreferrer">{t("no site do Vetorial ID")}</a>{t(": o cadastro vale para todos os apps. Esqueceu a senha? Recupere por e-mail ou SMS no mesmo site.")}</p>
      <div className="text-center"><SeletorDeIdioma /></div>
    </main>
  );
}
