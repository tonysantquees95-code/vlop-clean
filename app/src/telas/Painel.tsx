import { useCallback, useEffect, useRef, useState } from "react";
import { useMotor } from "../estado";
import { acrescentar, bytes, tempoLigado } from "../formato";
import { Icone, type NomeIcone } from "../icones";
import type { Diagnostico } from "../ponte";
import { avaliar, dicaDeTemperatura, tomDoNivel } from "../temperatura";
import { CartaoChipset } from "./CartaoChipset";
import { Aviso, AnelDeSaude, Barra, Botao, Cartao, Grafico, Velocimetro } from "../ui";
import { useT, t as tx, tf } from "../i18n";

/** Valores já suavizados (média móvel) que alimentam a nota. */
export type Suaves = { cpu: number; ram: number; temp: number | null };

/**
 * Saúde de 0 a 100 pelo estado geral do aparelho: armazenamento, bateria, temperatura
 * e pressão sustentada de memória. O uso momentâneo do processador quase não pesa:
 * ele mostra carga, não desgaste.
 */
export function notaDeSaude(d: Diagnostico, s?: Suaves): { nota: number; dicas: string[] } {
  const ram = s?.ram ?? d.memoria.percentual;
  const cpu = s?.cpu ?? d.cpu_uso;
  let nota = 100;
  const dicas: string[] = [];
  const perde = (v: number, de: number, ate: number, peso: number) => Math.round(peso * Math.max(0, Math.min(1, (v - de) / (ate - de))));
  const disco = d.discos[0];
  if (disco) { const p = perde(disco.percentual_usado, 75, 98, 30); if (p > 3) { nota -= p; dicas.push(tf`O disco ${disco.ponto} está ficando cheio.`); } }
  if (d.bateria) {
    const p = perde(100 - d.bateria.saude, 15, 50, 25);
    if (p > 3) { nota -= p; dicas.push(tx("A bateria já perdeu boa parte da capacidade.")); }
  }
  { // a régua de cada peça (e o estado térmico do Android) decide; 44 °C no processador não é febre
    const t = avaliar(d.sensores ?? [], d.termico);
    const p = t.nivel === 3 ? 25 : t.nivel === 2 ? 12 : t.nivel === 1 ? 2 : 0;
    const dica = dicaDeTemperatura(t);
    if (dica) { nota -= p; dicas.push(dica); }
  }
  { const p = perde(ram, 85, 98, 15); if (p > 3) { nota -= p; dicas.push(tx("A memória está bem pressionada.")); } }
  { const p = perde(cpu, 92, 100, 5); if (p > 1) { nota -= p; dicas.push(tx("O processador está sob carga constante.")); } }
  return { nota: Math.max(0, Math.min(100, nota)), dicas };
}

const Ficha = ({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) => (
  <Cartao className="!p-3 text-center"><div className="text-[11px] uppercase tracking-[0.16em] text-suave">{rotulo}</div><div className="num mt-1 text-xl font-semibold">{valor}</div>{detalhe && <div className="num text-xs text-suave">{detalhe}</div>}</Cartao>
);

/** Acesso rápido: um toque leva direto para os arquivos mais usados (a aba Arquivos abre já no lugar escolhido). */
function AcessoRapido({ abrir }: { abrir: (o: { colecao?: string; pasta?: string }) => void }) {
  const t = useT();
  const motor = useMotor();
  const [downloads, setDownloads] = useState<string | null>(null);
  useEffect(() => { void motor.pastasConhecidas().then((l) => setDownloads(l.find((f) => /download/i.test(f.id) || /[\\/]downloads?$/i.test(f.caminho))?.caminho ?? null)).catch(() => undefined); }, [motor]);
  const itens: { rotulo: string; icone: NomeIcone; fazer: () => void }[] = [
    { rotulo: tx("Recentes"), icone: "recentes", fazer: () => abrir({ colecao: "recentes" }) },
    ...(downloads ? [{ rotulo: "Downloads", icone: "compactados" as NomeIcone, fazer: () => abrir({ pasta: downloads }) }] : []),
    { rotulo: tx("Documentos"), icone: "documentos", fazer: () => abrir({ colecao: "documentos" }) },
    { rotulo: tx("Fotos"), icone: "imagens", fazer: () => abrir({ colecao: tx("imagens") }) },
    { rotulo: tx("Vídeos"), icone: "videos", fazer: () => abrir({ colecao: "videos" }) },
    { rotulo: tx("Todos os arquivos"), icone: "arquivos", fazer: () => abrir({}) }
  ];
  return (
    <Cartao titulo={t("Acesso rápido aos arquivos")}>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">{itens.map((i) => (
        <li key={i.rotulo}><button className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-borda bg-white/5 px-3 py-3 text-left text-sm hover:bg-white/10" onClick={i.fazer}><span className="text-neon"><Icone nome={i.icone} tam={20} /></span>{t(i.rotulo)}</button></li>
      ))}</ul>
    </Cartao>
  );
}

export function Painel({ ir, abrirArquivos }: { ir: (aba: string) => void; abrirArquivos?: (o: { colecao?: string; pasta?: string }) => void }) {
  const t = useT();
  const motor = useMotor();
  const [d, setD] = useState<Diagnostico | null>(null);
  const [erro, setErro] = useState("");
  const [hist, setHist] = useState<{ cpu: number[]; ram: number[] }>({ cpu: [], ram: [] });
  const vivo = useRef(true);
  const anterior = useRef<{ rx: number; tx: number; t: number } | null>(null);
  const emas = useRef<Suaves | null>(null);
  const notaMostrada = useRef<number | null>(null);
  const [suave, setSuave] = useState<{ s: Suaves; nota: number } | null>(null);
  const [veloc, setVeloc] = useState<{ down: number; up: number } | null>(null);

  const ler = useCallback(async () => {
    try {
      const x = await motor.diagnostico(8);
      if (!vivo.current) return;
      const ema = (a: number, b: number) => a + (b - a) * 0.25;
      const ant = emas.current;
      const s: Suaves = ant
        ? { cpu: ema(ant.cpu, x.cpu_uso), ram: ema(ant.ram, x.memoria.percentual), temp: x.temperatura_max == null ? null : ema(ant.temp ?? x.temperatura_max, x.temperatura_max) }
        : { cpu: x.cpu_uso, ram: x.memoria.percentual, temp: x.temperatura_max };
      emas.current = s;
      // a nota anda no máximo 1 ponto por leitura: nunca dá salto
      const alvo = notaDeSaude(x, s).nota;
      const m = notaMostrada.current;
      const nota = m == null ? alvo : m + Math.max(-1, Math.min(1, alvo - m));
      notaMostrada.current = nota;
      setSuave({ s, nota });
      setD(x);
      setErro("");
      if (x.rede) {
        const agora = Date.now();
        const a = anterior.current;
        if (a && agora > a.t && x.rede.recebido >= a.rx) setVeloc({ down: ((x.rede.recebido - a.rx) * 1000) / (agora - a.t), up: ((x.rede.enviado - a.tx) * 1000) / (agora - a.t) });
        anterior.current = { rx: x.rede.recebido, tx: x.rede.enviado, t: agora };
      }
      setHist((h) => ({ cpu: acrescentar(h.cpu, x.cpu_uso), ram: acrescentar(h.ram, x.memoria.percentual) }));
    } catch (e) {
      if (vivo.current) setErro(e instanceof Error ? e.message : String(e));
    }
  }, [motor]);

  useEffect(() => {
    vivo.current = true;
    void ler();
    const t = setInterval(() => void ler(), 2000);
    return () => { vivo.current = false; clearInterval(t); };
  }, [ler]);

  if (!d) return <div className="py-16 text-center text-suave">{erro || t("Lendo o seu aparelho…")}</div>;
  const disco = d.discos[0];
  const saude = notaDeSaude(d, suave?.s);
  const nota = Math.round(suave?.nota ?? saude.nota);
  const sv = suave?.s;
  const termica = avaliar(d.sensores ?? [], d.termico);
  const swapPct = d.swap_total ? Math.min(100, ((d.swap_usado ?? 0) / d.swap_total) * 100) : null;
  return (
    <div className="space-y-4">
      {erro && <Aviso tom="erro">{erro}</Aviso>}
      <Cartao className="text-center">
        <p className="text-sm text-suave">{t(d.maquina || "Este aparelho")} · {t(d.sistema)} · {t("ligado há")} {tempoLigado(d.ligado_ha_s)}</p>
        <div className="mt-3"><AnelDeSaude valor={nota} rotulo={t("saúde")} /></div>
        <div className="mx-auto mt-2 min-h-14 max-w-full text-center text-sm leading-[1.375rem] text-suave">{saude.dicas.length ? saude.dicas.slice(0, 2).map((dica) => <div key={dica}>{t(dica)}</div>) : <><div>{t("Tudo certo por aqui.")}</div><div>{t("Que tal liberar mais espaço?")}</div></>}</div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Botao variante="primario" className="brilho !min-h-12 px-6" onClick={() => ir("otimizar")}><Icone nome="otimizar" tam={18} />{t("Otimizar…")}</Botao>
          <Botao className="!min-h-12" onClick={() => ir("seguranca")}><Icone nome="seguranca" tam={18} />{t("Segurança")}</Botao>
        </div>
      </Cartao>

      {abrirArquivos && <AcessoRapido abrir={abrirArquivos} />}

      <CartaoChipset d={d} historico={hist.cpu} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Cartao><Velocimetro valor={sv?.cpu ?? d.cpu_uso} rotulo={t(d.cpu_estimado ? "CPU (estimada)" : "CPU")} detalhe={t(`${d.cpu_nucleos} núcleos`)} /></Cartao>
        <Cartao><Velocimetro valor={sv?.ram ?? d.memoria.percentual} rotulo="RAM" detalhe={`${bytes(d.memoria.usada)} ${t("de")} ${bytes(d.memoria.total)}${d.swap_total ? ` · +${bytes(d.swap_total)} virtual` : ""}`} /></Cartao>
        <Cartao>{disco ? <Velocimetro valor={disco.percentual_usado} rotulo={t(`Disco ${disco.ponto}`)} detalhe={`${disco.tipo} · ${bytes(disco.livre)} ${t("livres")}`} /> : <p className="py-10 text-center text-sm text-suave">{t("Sem disco lido.")}</p>}</Cartao>
        <Cartao>
          {d.temperatura_max != null ? <Velocimetro valor={termica.fracao} numero={termica.sensor?.celsius ?? d.temperatura_max} tom={tomDoNivel(termica.nivel)} rotulo={t("Temperatura")} unidade="°C" detalhe={termica.detalhe} />
            : swapPct != null ? <Velocimetro valor={swapPct} rotulo={t("Memória virtual")} detalhe={`${bytes(d.swap_usado ?? 0)} ${t("de")} ${bytes(d.swap_total ?? 0)}`} />
            : d.bateria ? <Velocimetro valor={d.bateria.nivel} rotulo={t("Bateria")} detalhe={t(d.bateria.estado)} />
            : <p className="py-10 text-center text-sm text-suave">{t("Sem mais sensores neste aparelho.")}</p>}
        </Cartao>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Ficha rotulo={t("Ligado há")} valor={tempoLigado(d.ligado_ha_s)} />
        <Ficha rotulo={t("Processos")} valor={String(d.processos_total ?? d.processos.length)} detalhe={t("em execução")} />
        <Ficha rotulo={t("Rede")} valor={d.rede ? (d.rede.tipo ?? `↓ ${bytes(d.rede.recebido)}`) : "—"} detalhe={d.rede ? (veloc ? `↓ ${bytes(veloc.down)}/s · ↑ ${bytes(veloc.up)}/s` : `↓ ${bytes(d.rede.recebido)} · ↑ ${bytes(d.rede.enviado)}`) : undefined} />
        <Ficha rotulo={t("Processador")} valor={t(`${d.cpu_nucleos} núcleos`)} detalhe={d.cpu_nome ? d.cpu_nome.replace(/\(R\)|\(TM\)/g, "").slice(0, 30) : undefined} />
      </div>

      <Cartao titulo={t("Consumo em tempo real")}><Grafico series={[{ nome: "CPU", cor: "var(--color-neon)", valores: hist.cpu }, { nome: "RAM", cor: "var(--color-magenta)", valores: hist.ram }]} /></Cartao>

      <div className="grid gap-3 md:grid-cols-2">
        <Cartao titulo={t(d.processos.some((x) => x.tempo_uso_s != null) ? "Apps mais usados hoje" : "Quem mais consome")}>
          <ul className="space-y-2">{d.processos.map((p) => (
            <li key={p.pid} className="flex items-center justify-between gap-2 text-sm"><span className="min-w-0 truncate">{p.nome}</span><span className="num flex-none text-xs text-suave">{p.tempo_uso_s != null ? t(`${Math.max(1, Math.round(p.tempo_uso_s / 60))} min hoje`) : `${p.cpu.toFixed(0)}% CPU · ${bytes(p.memoria)}`}</span></li>
          ))}</ul>
        </Cartao>
        <Cartao titulo={t("Armazenamento e bateria")}>
          <ul className="space-y-3">
            {d.discos.map((x) => (
              <li key={x.ponto}><div className="mb-1 flex justify-between text-sm"><span>{x.ponto} · {x.tipo}</span><span className="num text-xs text-suave">{bytes(x.total - x.livre)} / {bytes(x.total)} · {t("saúde")} {x.saude}</span></div><Barra valor={x.percentual_usado} rotulo={t(`Uso de ${x.ponto}`)} /></li>
            ))}
            {d.bateria && <li><div className="mb-1 flex justify-between text-sm"><span>{t("Bateria")} · {t(d.bateria.estado)}</span><span className="num text-xs text-suave">{t(`saúde ${Math.round(d.bateria.saude)}%`)}</span></div><Barra valor={100 - d.bateria.nivel} rotulo={t("Bateria usada")} /><div className="num mt-1 text-xs text-suave">{t(`${Math.round(d.bateria.nivel)}% de carga`)}</div></li>}
          </ul>
        </Cartao>
      </div>
    </div>
  );
}
