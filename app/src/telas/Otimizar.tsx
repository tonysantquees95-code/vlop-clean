import { useCallback, useEffect, useState } from "react";
import { useMotor } from "../estado";
import { bytes } from "../formato";
import type { AlvoDeLimpeza, ItemLimpeza } from "../ponte";
import { useT, t, tf } from "../i18n";
import { Aviso, Botao, Cartao } from "../ui";

interface Linha { alvo: AlvoDeLimpeza; tamanho: number; itens: ItemLimpeza[] }

/** Otimização com escolha: o usuário vê o que será limpo, quanto espaço volta e marca o que quer. */
export function Otimizar() {
  const motor = useMotor();
  const t = useT();
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [memoria, setMemoria] = useState(true);
  // no Android 14 ou mais novo o sistema não deixa um app fechar os outros: a opção nem aparece
  const [semRam, setSemRam] = useState(false);
  useEffect(() => { void motor.aparelho?.dados().then((d) => { if (!d.pode_encerrar_apps) { setSemRam(true); setMemoria(false); } }).catch(() => undefined); }, [motor]);
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState("");
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const [limites, setLimites] = useState<Record<string, number>>({});
  const [erro, setErro] = useState("");

  const analisar = useCallback(async () => {
    setErro("");
    try {
      const alvos = await motor.alvosDeLimpeza();
      const plano = await motor.planejarLimpeza(alvos.map((a) => a.id));
      const por = new Map(plano.por_alvo);
      const itensPorAlvo = new Map<string, ItemLimpeza[]>();
      for (const item of plano.itens ?? []) {
        const lista = itensPorAlvo.get(item.alvo) ?? [];
        lista.push(item);
        itensPorAlvo.set(item.alvo, lista);
      }
      const l = alvos.map((a) => ({ alvo: a, tamanho: por.get(a.id) ?? 0, itens: (itensPorAlvo.get(a.id) ?? []).sort((x, y) => y.bytes - x.bytes) }));
      setLinhas(l);
      setMarcados(new Set(l.filter((x) => x.tamanho > 0).map((x) => x.alvo.id)));
    } catch (e) { setErro(e instanceof Error ? e.message : String(e)); setLinhas([]); }
  }, [motor]);

  useEffect(() => { void analisar(); }, [analisar]);

  const total = (linhas ?? []).filter((l) => marcados.has(l.alvo.id)).reduce((s, l) => s + l.tamanho, 0);
  const alternar = (id: string) => setMarcados((m) => { const n = new Set(m); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const todos = !!linhas?.length && linhas.every((l) => marcados.has(l.alvo.id));
  const alternarLista = (id: string) => setAbertos((a) => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  async function otimizar() {
    setOcupado(true); setResultado(""); setErro("");
    try {
      const partes: string[] = [];
      if (marcados.size) {
        const r = await motor.executarLimpeza([...marcados], false);
        partes.push(tf`${r.apagados} arquivos removidos (${bytes(r.liberado_bytes)} liberados)${r.falhas.length ? tf`, ${r.falhas.length} em uso foram pulados` : ""}.`);
      }
      if (memoria) {
        const m = await motor.otimizarMemoria();
        partes.push(`${m.nota || (m.suportado ? t("Memória otimizada.") : "")}${m.suportado && m.liberado_bytes > 0 ? tf` Voltaram ${bytes(m.liberado_bytes)} de RAM.` : ""}`);
      }
      setResultado(partes.filter(Boolean).join(" ") || t("Nada foi marcado."));
      await analisar();
    } catch (e) { setErro(e instanceof Error ? e.message : String(e)); }
    setOcupado(false);
  }

  const painel = motor.painel;
  const [painelLigado, setPainelLigado] = useState(false);
  const [dicaPainel, setDicaPainel] = useState("");
  useEffect(() => { if (painel) void painel.estado().then((e) => setPainelLigado(e.ligado)).catch(() => undefined); }, [painel]);
  async function alternarPainel() {
    if (!painel) return;
    setDicaPainel("");
    try {
      const r = await painel.alternar();
      setPainelLigado(r.ligado);
      if (!r.permissao) setDicaPainel(t("Libere “Sobrepor a outros apps” para o Vlop Clean na tela que abriu, volte e toque de novo."));
    } catch (e) { setDicaPainel(e instanceof Error ? e.message : String(e)); }
  }

  return (
    <div className="space-y-4">
      {painel && (
        <Cartao titulo={t("Widget de desempenho")}>
          <p className="mb-3 text-sm text-suave">{motor.plataforma === "windows" ? t("Uma janelinha sempre visível na área de trabalho com CPU, RAM, temperatura e o botão Liberar RAM.") : semRam ? t("RAM, temperatura e bateria ao vivo por cima de qualquer app, com toque para abrir o Vlop Clean.") : t("RAM, temperatura e bateria ao vivo por cima de qualquer app, com toque para liberar RAM.")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Botao onClick={() => void alternarPainel()}>{painelLigado ? (motor.plataforma === "windows" ? t("Fechar widget") : t("Desligar painel na tela")) : (motor.plataforma === "windows" ? t("Mostrar widget na área de trabalho") : t("Mostrar painel na tela"))}</Botao>
            {motor.plataforma === "android" && <p className="text-xs text-suave">{tf`Toque no painel para ${semRam ? t("abrir o Vlop Clean") : t("liberar RAM")}, arraste para mover e segure para fechar. Para o widget da tela inicial: segure um espaço vazio da tela inicial › Widgets › Vlop Clean.`}</p>}
          </div>
          {dicaPainel && <p className="mt-2 text-xs text-aviso">{dicaPainel}</p>}
        </Cartao>
      )}
      <Cartao titulo={t("O que você quer otimizar?")} acao={<Botao className="!min-h-9 !px-3 text-xs" onClick={() => setMarcados(todos ? new Set() : new Set((linhas ?? []).map((l) => l.alvo.id)))}>{todos ? t("Desmarcar tudo") : t("Marcar tudo")}</Botao>}>
        {!linhas ? <p className="text-sm text-suave">{t("Calculando o que dá para limpar…")}</p> : linhas.length === 0 ? <p className="text-sm text-suave">{t("Nenhuma pasta de limpeza encontrada neste aparelho.")}</p> : (
          <>
            {linhas.some((l) => l.itens.length > 0) && <p className="mb-2 text-xs font-semibold text-neon">{t("Prévia: nada foi apagado ainda")}</p>}
            <ul className="space-y-2">{linhas.map((l) => {
              const limite = limites[l.alvo.id] ?? 200;
              const aberto = abertos.has(l.alvo.id);
              return (
              <li key={l.alvo.id} className="rounded-xl border border-borda">
                <label className="flex cursor-pointer items-center gap-3 p-3 hover:bg-white/5">
                  <input type="checkbox" className="size-5" checked={marcados.has(l.alvo.id)} onChange={() => alternar(l.alvo.id)} />
                  <span className="min-w-0 flex-1"><span className="block text-sm">{t(l.alvo.rotulo)}</span><span className="block truncate text-xs text-suave">{l.alvo.pasta}</span></span>
                  <span className="num flex-none text-sm text-neon">{l.tamanho > 0 ? bytes(l.tamanho) : t("limpo")}</span>
                </label>
                {l.itens.length > 0 && (
                  <div className="border-t border-borda px-3 py-2">
                    <button type="button" aria-expanded={aberto} className="min-h-9 text-xs font-semibold text-neon" onClick={() => alternarLista(l.alvo.id)}>
                      {aberto ? t("Esconder lista") : t(`Ver arquivos que serão apagados (${l.itens.length})`)}
                    </button>
                    {aberto && (
                      <>
                        <ul className="max-h-64 space-y-1 overflow-auto text-xs">
                          {l.itens.slice(0, limite).map((item) => (
                            <li key={item.caminho} className="flex items-baseline gap-2">
                              <span className="min-w-0 flex-1 break-all text-suave">{item.caminho}</span>
                              <span className="num flex-none text-neon">{bytes(item.bytes)}</span>
                            </li>
                          ))}
                        </ul>
                        {l.itens.length > limite && (
                          <button type="button" className="mt-1 min-h-9 text-xs font-semibold text-neon" onClick={() => setLimites((m) => ({ ...m, [l.alvo.id]: limite + 200 }))}>
                            {t(`Mostrar mais (restam ${l.itens.length - limite})`)}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </li>
              );
            })}</ul>
          </>
        )}
        {!semRam && <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl border border-borda p-3 hover:bg-white/5">
          <input type="checkbox" className="size-5" checked={memoria} onChange={(e) => setMemoria(e.target.checked)} />
          <span className="min-w-0 flex-1"><span className="block text-sm">{t("Liberar memória RAM")}</span><span className="block text-xs text-suave">{motor.plataforma === "android" ? t("Pede ao Android para encerrar os apps que estão parados em segundo plano (não mexe no app aberto nem no sistema).") : t("Pede aos programas abertos que devolvam memória que não estão usando.")}</span></span>
        </label>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Botao variante="primario" className="brilho !min-h-12 px-6" disabled={ocupado || (!marcados.size && !memoria)} onClick={otimizar}>{ocupado ? t("Otimizando…") : t("Otimizar selecionados")}</Botao>
          <span className="text-sm text-suave">{marcados.size ? tf`Vão voltar cerca de ${bytes(total)}.` : t("Marque pelo menos um item.")}</span>
          <Botao className="ml-auto !min-h-9 !px-3 text-xs" disabled={ocupado} onClick={() => void analisar()}>{t("Analisar de novo")}</Botao>
        </div>
        <p className="mt-2 text-xs text-suave">{t("Só arquivos temporários e caches parados há horas são apagados, nunca seus documentos. Arquivos em uso são pulados.")}</p>
      </Cartao>

      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {resultado && <Aviso tom="ok">{resultado}</Aviso>}

    </div>
  );
}
