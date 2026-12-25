// Componentes React do kit. Usam as classes de tema.css (importe uma vez no app: import "./vetorial-kit/tema.css").
import { createElement, useEffect, useState, type ReactNode } from "react";
import { ICONES, type NomeIcone } from "./icones.ts";
import { ROTULO_NOVIDADE, type Novidade } from "./novidades.ts";
import { aoMudarAtalho, instalarAtalho, jaInstalado, prepararAtalho, textoAjudaAtalho } from "./atalho.ts";
import { porcentagem, tamanhoLegivel, type InfoVersao } from "./versao.ts";
import type { PassoGuia } from "./boasvindas.ts";

export function Icone({ nome, tamanho = 22, rotulo }: { nome: NomeIcone; tamanho?: number; rotulo?: string }) {
  return (
    <svg
      width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      role={rotulo ? "img" : undefined} aria-label={rotulo} aria-hidden={rotulo ? undefined : true}
    >
      {ICONES[nome].map(({ t, ...resto }, i) => createElement(t, { key: i, ...resto }))}
    </svg>
  );
}

function Caixa({ titulo, rotulo, children }: { titulo: string; rotulo?: string; children: ReactNode }) {
  return (
    <div className="vk-veu" role="dialog" aria-modal="true" aria-label={rotulo ?? titulo}>
      <div className="vk-caixa">{children}</div>
    </div>
  );
}

/** "O que há de novo". `versao` é o texto mostrado, ex.: "Vlop Clean 1.112". */
export function TelaNovidades({ itens, versao, aoFechar }: { itens: Novidade[]; versao?: string; aoFechar: () => void }) {
  return (
    <Caixa titulo="O que há de novo">
      <div>
        <h2>O que há de novo</h2>
        <p className="vk-suave">{versao ? `${versao} · ` : ""}o que mudou desde a última vez que você abriu</p>
      </div>
      <ul className="vk-rolagem">
        {itens.map((n) => (
          <li key={n.id} className="vk-item">
            <span className={`vk-selo vk-selo-${n.tipo}`}>{ROTULO_NOVIDADE[n.tipo]}</span>
            <b>{n.titulo}</b>
            <p>{n.texto}</p>
          </li>
        ))}
      </ul>
      <button type="button" className="vk-botao vk-botao-primario" onClick={aoFechar}>Entendi</button>
    </Caixa>
  );
}

/** Guia de boas-vindas com as permissões no início. Cada passo pode pedir uma permissão, dizendo para que serve. */
export function GuiaBoasVindas({ app, passos, aoConcluir }: { app: string; passos: PassoGuia[]; aoConcluir: () => void }) {
  const [i, setI] = useState(0);
  const [pedindo, setPedindo] = useState(false);
  const p = passos[i];
  const ultimo = i >= passos.length - 1;
  const avancar = () => (ultimo ? aoConcluir() : setI(i + 1));
  async function permitir() {
    if (!p?.permissao) return avancar();
    setPedindo(true);
    try { await p.permissao.pedir(); } catch { /* recusou: segue, e o app pede de novo na hora de usar */ }
    setPedindo(false);
    avancar();
  }
  if (!p) return null;
  return (
    <Caixa titulo={`Boas-vindas ao ${app}`}>
      <div className="vk-passos" aria-label={`Passo ${i + 1} de ${passos.length}`}>
        {passos.map((_, k) => <span key={k} data-feito={k <= i ? "" : undefined} />)}
      </div>
      <div>
        <h2>{p.titulo}</h2>
        <p className="vk-suave" style={{ fontSize: 15, marginTop: 8 }}>{p.texto}</p>
        {p.permissao && <p className="vk-suave" style={{ marginTop: 10 }}><b>{p.permissao.nome}:</b> {p.permissao.porque}</p>}
      </div>
      <div className="vk-linha">
        {p.permissao ? (
          <>
            <button type="button" className="vk-botao" onClick={avancar} disabled={pedindo}>Agora não</button>
            <button type="button" className="vk-botao vk-botao-primario" onClick={() => void permitir()} disabled={pedindo}>{pedindo ? "Aguardando…" : "Permitir"}</button>
          </>
        ) : (
          <>
            {i > 0 && <button type="button" className="vk-botao" onClick={() => setI(i - 1)}>Voltar</button>}
            <button type="button" className="vk-botao vk-botao-primario" onClick={avancar}>{ultimo ? "Começar" : "Continuar"}</button>
          </>
        )}
      </div>
    </Caixa>
  );
}

/** Botão "Instalar" (atalho na tela inicial), no alto à direita dos apps web. Some quando já está instalado. */
export function BotaoInstalarAtalho({ escondido = false }: { escondido?: boolean }) {
  const [instalado, setInstalado] = useState(() => escondido || jaInstalado());
  const [ajuda, setAjuda] = useState(false);
  useEffect(() => {
    prepararAtalho();
    return aoMudarAtalho(() => setInstalado(escondido || jaInstalado()));
  }, [escondido]);
  if (instalado) return null;
  return (
    <>
      <button type="button" className="vk-instalar" onClick={() => void instalarAtalho().then((r) => r === "ajuda" && setAjuda(true))}>
        <Icone nome="instalar" tamanho={18} /> Instalar
      </button>
      {ajuda && (
        <Caixa titulo="Instalar na tela inicial">
          <h2>Instalar na tela inicial</h2>
          <p className="vk-suave" style={{ fontSize: 15 }}>{textoAjudaAtalho(navigator.userAgent)}</p>
          <button type="button" className="vk-botao vk-botao-primario" onClick={() => setAjuda(false)}>Entendi</button>
        </Caixa>
      )}
    </>
  );
}

/** Como cada plataforma baixa e instala (Android, Windows, Linux). */
export interface MotorDeAtualizacao {
  podeAtualizar: boolean;
  baixar(url: string, sha256: string, tamanho: number): Promise<void>;
  progresso(): Promise<{ estado: "baixando" | "pronta" | "erro"; feitos: number; total: number; erro?: string }>;
  instalar(): Promise<void>;
  /** texto do passo final, ex.: "O Android vai pedir a sua confirmação." */
  avisoInstalar: string;
}

const mensagem = (e: unknown, padrao: string) => (e instanceof Error ? e.message : typeof e === "string" ? e : padrao);

/** Aviso de atualização no padrão da suíte: verificar → barra do download → a pessoa toca em Instalar agora. */
export function AvisoAtualizacao({ app, nova, motor, baixarSozinho = false, aoSemSuporte }: {
  app: string; nova: InfoVersao; motor: MotorDeAtualizacao; baixarSozinho?: boolean; aoSemSuporte?: () => void;
}) {
  const [fase, setFase] = useState<"nova" | "baixando" | "pronta" | "erro">("nova");
  const [feitos, setFeitos] = useState(0);
  const [total, setTotal] = useState(nova.tamanho);
  const [erro, setErro] = useState("");
  const versao = `${app} 1.${nova.numero}`;

  async function baixar() {
    if (!motor.podeAtualizar) { aoSemSuporte?.(); return; }
    setErro(""); setFase("baixando"); setFeitos(0);
    try { await motor.baixar(nova.url, nova.sha256, nova.tamanho); }
    catch (e) { setFase("erro"); setErro(mensagem(e, "Não consegui baixar agora.")); }
  }
  useEffect(() => { if (baixarSozinho && motor.podeAtualizar) void baixar(); }, [nova.numero]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (fase !== "baixando") return;
    let vivo = true;
    const t = setInterval(() => {
      void motor.progresso().then((p) => {
        if (!vivo) return;
        setFeitos(p.feitos); if (p.total > 0) setTotal(p.total);
        if (p.estado === "pronta") setFase("pronta");
        else if (p.estado === "erro") { setFase("erro"); setErro(p.erro || "Não consegui baixar a atualização."); }
      }).catch(() => undefined);
    }, 500);
    return () => { vivo = false; clearInterval(t); };
  }, [fase, motor]);
  async function instalar() {
    setErro("");
    try { await motor.instalar(); } catch (e) { setFase("erro"); setErro(mensagem(e, "Não consegui instalar agora.")); }
  }
  const pct = porcentagem(feitos, total, fase === "pronta");
  return (
    <div className="vk-item" role="status" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Icone nome="atualizar" tamanho={20} />
        <b>
          {fase === "nova" && `Tem versão nova: ${versao}`}
          {fase === "baixando" && `Baixando ${versao}${pct !== null ? ` · ${pct}%` : "…"}`}
          {fase === "pronta" && `${versao} pronto para instalar`}
          {fase === "erro" && (erro || "Não consegui atualizar agora.")}
        </b>
      </div>
      {fase === "baixando" && total > 0 && <p className="vk-suave">{tamanhoLegivel(feitos)} de {tamanhoLegivel(total)}</p>}
      {fase === "pronta" && <p className="vk-suave">{motor.avisoInstalar}</p>}
      {(fase === "baixando" || fase === "pronta") && (
        <div className="vk-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? undefined} data-indefinida={pct === null ? "" : undefined}>
          <i style={pct === null ? undefined : { width: `${pct}%` }} />
        </div>
      )}
      <div className="vk-linha">
        {fase === "nova" && <button type="button" className="vk-botao vk-botao-primario" onClick={() => void baixar()}>Baixar</button>}
        {fase === "erro" && <button type="button" className="vk-botao" onClick={() => void baixar()}>Tentar de novo</button>}
        {fase === "pronta" && <button type="button" className="vk-botao vk-botao-primario" onClick={() => void instalar()}>Instalar agora</button>}
      </div>
    </div>
  );
}

/** Opções de escolha com a selecionada bem clara (padrão dos Ajustes). */
export function Opcoes<T extends string>({ rotulo, valor, opcoes, aoEscolher }: {
  rotulo: string; valor: T; opcoes: { valor: T; nome: string }[]; aoEscolher: (v: T) => void;
}) {
  return (
    <div className="vk-opcoes" role="radiogroup" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button key={o.valor} type="button" role="radio" aria-checked={o.valor === valor} className="vk-opcao" onClick={() => aoEscolher(o.valor)}>
          <span className="vk-marca"><Icone nome="marcado" tamanho={18} /></span>{o.nome}
        </button>
      ))}
    </div>
  );
}
