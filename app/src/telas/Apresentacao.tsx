import { Icone } from "../icones";
import { useRef, useState } from "react";
import { aceitarTermos, marcarTourVisto, TERMOS, tourVisto, TOUR } from "../apresentacao";
import { marcarVisto, ultimoId } from "../novidades";
import { useMotor } from "../estado";
import { LogoVivo } from "../logo";
import { ListaDePermissoes, usePermissoes } from "./Permissoes";
import { SeletorDeIdioma, useT, t } from "../i18n";

type Fase = "tour" | "permissoes" | "termos";

/** Primeira abertura: conhecer as funções, entender as permissões e aceitar os termos. */
export function Apresentacao({ aoConcluir }: { aoConcluir: (soTermos: boolean) => void }) {
  const t = useT();
  // quem já usava o Vlop Clean e só precisa aceitar termos novos não passa pela apresentação de novo
  const [soTermos] = useState(() => tourVisto());
  const [fase, setFase] = useState<Fase>(soTermos ? "termos" : "tour");
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-fundo">
      <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col px-5 pb-4 pt-6">
        <div className="mb-3 flex justify-end"><SeletorDeIdioma /></div>
        {fase === "tour" && <Tour aoTerminar={() => setFase("permissoes")} />}
        {fase === "permissoes" && <Permissoes aoVoltar={() => setFase("tour")} aoContinuar={() => setFase("termos")} />}
        {soTermos && <p className="mb-3 rounded-xl border border-neon/40 bg-neon/10 px-3 py-2 text-sm">{t("Atualizamos os termos de uso: corrigimos a parte de privacidade e do Cofre. Leia e aceite para continuar.")}</p>}
        {fase === "termos" && <Termos aoVoltar={soTermos ? undefined : () => setFase("permissoes")} aoAceitar={() => { aceitarTermos(); marcarTourVisto(); if (!soTermos) marcarVisto(ultimoId()); aoConcluir(soTermos); }} />}
      </div>
    </div>
  );
}

/** Telas passando (deslize ou botões): cada função e como usar. Também abre pelos Ajustes. */
export function Tour({ aoTerminar, rotuloFinal = t("Continuar"), aoFechar }: { aoTerminar: () => void; rotuloFinal?: string; aoFechar?: () => void }) {
  const t = useT();
  const [i, setI] = useState(0);
  const inicio = useRef<number | null>(null);
  const p = TOUR[i]!;
  const ultimo = i === TOUR.length - 1;
  const ir = (d: number) => setI((x) => Math.max(0, Math.min(TOUR.length - 1, x + d)));
  return (
    <div className="flex min-h-0 flex-1 flex-col" onTouchStart={(e) => { inicio.current = e.touches[0]!.clientX; }} onTouchEnd={(e) => { if (inicio.current === null) return; const dx = e.changedTouches[0]!.clientX - inicio.current; inicio.current = null; if (Math.abs(dx) > 60) ir(dx < 0 ? 1 : -1); }}>
      <div className="flex items-center justify-between"><LogoVivo tam={32} />{aoFechar ? <button onClick={aoFechar} aria-label={t("Fechar")} className="grid min-h-10 min-w-10 place-items-center text-xl text-suave">✕</button> : <button onClick={aoTerminar} className="min-h-10 px-3 text-sm text-suave underline">{t("Pular")}</button>}</div>
      <div className="rolagem flex min-h-0 flex-1 flex-col items-center [justify-content:safe_center] gap-4 overflow-y-auto text-center">
        <div className="shrink-0 grid h-24 w-24 place-items-center rounded-3xl border border-borda bg-painel text-neon shadow-[0_0_40px_-10px_var(--color-neon)]" aria-hidden><Icone nome={p.icone} tam={48} /></div>
        <h1 className="text-2xl font-extrabold">{t(p.titulo)}</h1>
        <p className="text-suave">{t(p.texto)}</p>
        {p.como && <ul className="w-full space-y-2 rounded-2xl border border-borda bg-painel p-4 text-left text-sm">{p.como.map((c) => <li key={c} className="flex gap-2"><span className="text-neon">›</span><span>{t(c)}</span></li>)}</ul>}
      </div>
      <div className="mb-4 flex justify-center gap-2" aria-label={`${t("Tela")} ${i + 1} ${t("de")} ${TOUR.length}`}>{TOUR.map((_, k) => <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? "w-8 bg-neon" : "w-3 bg-white/20"}`} />)}</div>
      <div className="flex gap-3">
        <button disabled={i === 0} onClick={() => ir(-1)} className="rounded-xl border border-borda px-5 py-3 disabled:opacity-30">{t("‹ Voltar")}</button>
        <button onClick={() => (ultimo ? aoTerminar() : ir(1))} className="flex-1 rounded-xl bg-neon py-3 font-extrabold text-fundo">{ultimo ? t(rotuloFinal) : t("Próximo ›")}</button>
      </div>
    </div>
  );
}

function Permissoes({ aoVoltar, aoContinuar }: { aoVoltar: () => void; aoContinuar: () => void }) {
  const t = useT();
  const motor = useMotor();
  const { lista, pedir } = usePermissoes();
  const android = motor.plataforma === "android";
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div><h1 className="text-2xl font-extrabold">{t("Permissões")}</h1><p className="mt-1 text-sm text-suave">{t("O Vlop Clean só pede o que precisa. Veja o que é usado e por quê:")}</p></div>
      <div className="rolagem min-h-0 flex-1 space-y-3 overflow-y-auto">
        {android && (lista ? <ListaDePermissoes lista={lista} pedir={(id) => void pedir(id)} /> : <p className="text-sm text-suave">{t("Conferindo…")}</p>)}
        {!android && (
          <>
            <div className="rounded-2xl border border-borda bg-painel p-4"><b><Icone nome="pasta" tam={18} className="mr-2 inline-block align-[-0.2em] text-neon" />{t("Seus arquivos")}</b><p className="mt-1 text-sm text-suave">{t("No computador o Vlop Clean lê e organiza as pastas que você usa (Downloads, Documentos…). Ele só move ou apaga o que você confirma ou o que uma regra sua mandar.")}</p></div>
            <div className="rounded-2xl border border-borda bg-painel p-4"><b><Icone nome="ajustes" tam={18} className="mr-2 inline-block align-[-0.2em] text-neon" />{t("Administrador")} <span className="ml-1 rounded-full bg-neon/15 px-2 py-0.5 text-[10px] uppercase tracking-wider text-neon">{t("opcional")}</span></b><p className="mt-1 text-sm text-suave">{t(motor.sistema === "linux" ? "Para desinstalar programas e fazer TRIM no SSD, o Linux mostra a própria janela de senha, só na hora em que você pedir. O Vlop Clean não vê a senha." : "Algumas otimizações de disco (como o TRIM) só funcionam se o Vlop Clean for aberto como administrador. Sem isso o resto funciona normalmente.")}</p></div>
            <div className="rounded-2xl border border-borda bg-painel p-4"><b><Icone nome="rede" tam={18} className="mr-2 inline-block align-[-0.2em] text-neon" />{t("Internet")}</b><p className="mt-1 text-sm text-suave">{t("Para entrar na sua conta, procurar atualizações e guardar o Cofre cifrado na nuvem. Seus arquivos não são enviados.")}</p></div>
          </>
        )}
      </div>
      <div className="flex gap-3">
        <button onClick={aoVoltar} className="rounded-xl border border-borda px-5 py-3">{t("‹ Voltar")}</button>
        <button onClick={aoContinuar} className="flex-1 rounded-xl bg-neon py-3 font-extrabold text-fundo">{t("Continuar")}</button>
      </div>
    </div>
  );
}

/** Termos de uso: na primeira vez é preciso aceitar; depois dá para reler pelos Ajustes. */
export function Termos({ aoAceitar, aoVoltar, aoFechar }: { aoAceitar?: () => void; aoVoltar?: () => void; aoFechar?: () => void }) {
  const t = useT();
  const [ok, setOk] = useState(false);
  return (
    <div className={`flex min-h-0 flex-1 flex-col gap-3 ${aoFechar ? "fixed inset-0 z-50 bg-fundo p-5" : ""}`}>
      <h1 className="text-2xl font-extrabold">{t("Termos de uso")}</h1>
      <div className="rolagem min-h-0 flex-1 space-y-4 overflow-y-auto rounded-2xl border border-borda bg-painel p-4 text-sm text-suave" tabIndex={0}>
        {TERMOS.map((termo) => <section key={termo.titulo}><h2 className="mb-1 font-bold text-texto">{t(termo.titulo)}</h2><p>{t(termo.texto)}</p></section>)}
      </div>
      {aoAceitar ? (
        <>
          <label className="flex cursor-pointer items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-neon" checked={ok} onChange={(e) => setOk(e.target.checked)} />{t("Li e aceito os termos de uso do Vlop Clean.")}</label>
          <div className="flex gap-3">
            {aoVoltar && <button onClick={aoVoltar} className="rounded-xl border border-borda px-5 py-3">{t("‹ Voltar")}</button>}
            <button disabled={!ok} onClick={aoAceitar} className="flex-1 rounded-xl bg-neon py-3 font-extrabold text-fundo disabled:opacity-40">{t("Aceitar e continuar")}</button>
          </div>
        </>
      ) : <button onClick={aoFechar} className="rounded-xl bg-neon py-3 font-extrabold text-fundo">{t("Fechar")}</button>}
    </div>
  );
}
