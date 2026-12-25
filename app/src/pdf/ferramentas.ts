// As ferramentas do Vlop Clean PDF: cada uma diz o que pede (arquivos e opções) e o que faz. A tela (Ferramentas.tsx) é montada a partir daqui,
// então ferramenta nova = uma entrada nesta lista. Tudo roda no aparelho.
import JSZip from "jszip";
import type { NomeIcone } from "../icones";
import * as ed from "./editar.ts";
import { achatar, porFolha, removerMetadados } from "./limpar.ts";
import { lerTarjas } from "./tarjas.ts";
import { fatorDoTamanho, lerEdicao, type TipoDeMarca } from "./marcas.ts";
import { blocosDe, gruposDe, lerPaginas, rotuloDe, todas } from "./paginas.ts";

export interface ArquivoPdf { nome: string; dados: Uint8Array }
export interface Resultado { nome: string; dados: Uint8Array; mime: string }
export type Valores = Record<string, string | number | boolean>;
export type Campo =
  | { id: string; tipo: "texto"; rotulo: string; dica?: string; padrao?: string; so?: (v: Valores) => boolean }
  | { id: string; tipo: "numero"; rotulo: string; min: number; max: number; padrao: number; so?: (v: Valores) => boolean }
  | { id: string; tipo: "escolha"; rotulo: string; opcoes: { id: string; nome: string }[]; padrao: string; so?: (v: Valores) => boolean }
  | { id: string; tipo: "sim"; rotulo: string; padrao: boolean; so?: (v: Valores) => boolean }
  | { id: string; tipo: "senha"; rotulo: string; dica?: string; so?: (v: Valores) => boolean }
  /** Editor "toque na página": guarda as marcas como texto (JSON de `Edicao`). `ferramentas` = o que a pessoa pode colocar. */
  /** Editor "arraste para cobrir": guarda as tarjas como texto (JSON de `Tarja[]`). */
  | { id: string; tipo: "tarjas"; rotulo: string; so?: (v: Valores) => boolean }
  | { id: string; tipo: "marcas"; rotulo: string; ferramentas: TipoDeMarca[]; so?: (v: Valores) => boolean };
export type Grupo = "organizar" | "otimizar" | "converter" | "editar" | "seguranca";
export const GRUPOS: { id: Grupo; nome: string }[] = [
  { id: "organizar", nome: "Organizar" }, { id: "otimizar", nome: "Otimizar" }, { id: "converter", nome: "Converter" }, { id: "editar", nome: "Editar" }, { id: "seguranca", nome: "Segurança" }
];
export type TipoDeEntrada = "pdf" | "imagem" | "docx" | "planilha";
/** O que cada tipo de entrada aceita e como aparece na tela. */
export const ENTRADAS: Record<TipoDeEntrada, { aceita: string; confere: (nome: string, mime: string) => boolean; um: string; varios: string; naoE: string; escolher: string; escolherVarios: string; icone: NomeIcone }> = {
  pdf: { aceita: ".pdf,application/pdf", confere: (n, m) => /\.pdf$/i.test(n) || m === "application/pdf", um: "PDF", varios: "PDFs", naoE: "não é um PDF.", escolher: "Escolher PDF", escolherVarios: "Escolher PDFs", icone: "pdf_doc" },
  imagem: { aceita: "image/*", confere: (n, m) => m.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(n), um: "Imagem", varios: "Imagens", naoE: "não é uma imagem.", escolher: "Escolher imagem", escolherVarios: "Escolher imagens", icone: "imagens" },
  docx: { aceita: ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document", confere: (n) => /\.docx$/i.test(n), um: "Documento do Word", varios: "Documentos do Word", naoE: "não é um documento do Word (.docx).", escolher: "Escolher o Word", escolherVarios: "Escolher documentos", icone: "pdf_texto" },
  planilha: { aceita: ".xlsx,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv", confere: (n) => /\.(xlsx|csv|tsv)$/i.test(n), um: "Planilha", varios: "Planilhas", naoE: "não é uma planilha (.xlsx ou .csv).", escolher: "Escolher a planilha", escolherVarios: "Escolher planilhas", icone: "pdf_comparar" }
};
export interface Execucao { saidas: Resultado[]; nota?: string }
export interface Ferramenta {
  id: string; nome: string; texto: string; icone: NomeIcone; grupo: Grupo;
  entrada: TipoDeEntrada; varios: boolean; ordenavel?: boolean;
  campos: Campo[];
  rodar(arquivos: ArquivoPdf[], v: Valores, senha: string | undefined, progresso: (feito: number, total: number) => void): Promise<Execucao>;
}

/** Abas da versão web: a ferramenta aparece em cada formato que ela usa. */
export type Formato = "pdf" | "word" | "excel" | "imagem";
export const FORMATOS: { id: Formato; nome: string; texto: string }[] = [
  { id: "pdf", nome: "PDF", texto: "Tudo para organizar, reduzir, editar e proteger PDFs." },
  { id: "word", nome: "Word", texto: "Converta entre Word, PDF e Excel." },
  { id: "excel", nome: "Excel", texto: "Converta planilhas entre Excel, PDF e Word." },
  { id: "imagem", nome: "Imagem", texto: "Transforme fotos em PDF e páginas de PDF em imagens." }
];
const FORMATOS_DA_FERRAMENTA: Record<string, Formato[]> = {
  "pdf-para-word": ["word", "pdf"], "word-para-pdf": ["word", "pdf"], "word-para-excel": ["word", "excel"], "excel-para-word": ["word", "excel"],
  "pdf-para-excel": ["excel", "pdf"], "escaneado-layout": ["word", "excel", "pdf"], "excel-para-pdf": ["excel", "pdf"], "imagem-para-pdf": ["imagem", "pdf"], "pdf-para-imagem": ["imagem", "pdf"]
};
export const formatosDe = (f: { id: string }): Formato[] => FORMATOS_DA_FERRAMENTA[f.id] ?? ["pdf"];

export const PDF = "application/pdf";
export const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const semExtensao = (nome: string): string => nome.replace(/\.[^.\\/]+$/, "");
const pdf = (nome: string, dados: Uint8Array): Resultado => ({ nome, dados, mime: PDF });
const txt = (v: Valores, id: string): string => String(v[id] ?? "").trim();
const num = (v: Valores, id: string): number => Number(v[id]);

/** Lê as páginas escritas, ou todas se o campo está vazio. */
export function paginasOuTodas(texto: string, total: number): number[] { return texto.trim() ? lerPaginas(texto, total) : todas(total); }

const PAGINAS = (rotulo = "Páginas", dica = "Exemplo: 1-3, 5, 8-"): Campo => ({ id: "paginas", tipo: "texto", rotulo, dica });

export const FERRAMENTAS: Ferramenta[] = [
  {
    id: "juntar", nome: "Juntar PDF", texto: "Une vários PDFs em um só, na ordem que você escolher.", icone: "pdf_juntar", grupo: "organizar", entrada: "pdf", varios: true, ordenavel: true, campos: [],
    async rodar(a, _v, senha) { return { saidas: [pdf("Juntado.pdf", await ed.juntar(a.map((x) => ({ dados: x.dados, senha }))))] }; }
  },
  {
    id: "dividir", nome: "Dividir PDF", texto: "Separa um PDF em vários: escolha as páginas olhando a prévia (o resto vai para outro arquivo), ou divida por trechos, a cada tantas páginas ou página por página.", icone: "pdf_dividir", grupo: "organizar", entrada: "pdf", varios: false,
    campos: [
      { id: "modo", tipo: "escolha", rotulo: "Como dividir", padrao: "escolhidas", opcoes: [{ id: "escolhidas", nome: "Escolher páginas" }, { id: "trechos", nome: "Por trechos" }, { id: "cada", nome: "A cada N páginas" }, { id: "todas", nome: "Página por página" }] },
      { id: "paginas", tipo: "texto", rotulo: "Páginas para o 1º arquivo (o resto vai para o 2º)", dica: "Toque nas páginas acima ou escreva: 3, 5", padrao: "", so: (v) => v.modo === "escolhidas" },
      { id: "trechos", tipo: "texto", rotulo: "Trechos (um arquivo para cada)", dica: "Exemplo: 1-3; 4-6; 7-", padrao: "", so: (v) => v.modo === "trechos" },
      { id: "n", tipo: "numero", rotulo: "Páginas por arquivo", min: 1, max: 500, padrao: 1, so: (v) => v.modo === "cada" }
    ],
    async rodar(a, v, senha) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      let grupos: number[][];
      let rotulos: string[] | null = null;
      if (v.modo === "escolhidas") {
        const quais = [...new Set(lerPaginas(txt(v, "paginas"), total))];
        const resto = todas(total).filter((p) => !quais.includes(p));
        grupos = resto.length ? [quais, resto] : [quais];
        rotulos = resto.length ? [`páginas ${rotuloDe(quais)}`, "restante"] : [`páginas ${rotuloDe(quais)}`];
      } else grupos = v.modo === "trechos" ? gruposDe(txt(v, "trechos"), total) : v.modo === "cada" ? blocosDe(total, num(v, "n")) : blocosDe(total, 1);
      if (grupos.length > 300) throw new Error("Isso geraria arquivos demais (mais de 300). Escolha trechos maiores.");
      const partes = await ed.dividir(a[0].dados, grupos, senha);
      const base = semExtensao(a[0].nome);
      return { saidas: partes.map((d, i) => pdf(`${base} (${rotulos ? rotulos[i] : "páginas " + rotuloDe(grupos[i])}).pdf`, d)), nota: `${partes.length} ${partes.length === 1 ? "arquivo" : "arquivos"}.` };
    }
  },
  {
    id: "extrair", nome: "Extrair páginas", texto: "Cria um PDF novo só com as páginas que você escolher.", icone: "pdf_extrair", grupo: "organizar", entrada: "pdf", varios: false, campos: [PAGINAS("Páginas a extrair")],
    async rodar(a, v, senha) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      const p = lerPaginas(txt(v, "paginas"), total);
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (páginas ${rotuloDe(p)}).pdf`, await ed.extrair(a[0].dados, p, senha))] };
    }
  },
  {
    id: "apagar", nome: "Apagar páginas", texto: "Tira do PDF as páginas que você não quer.", icone: "pdf_apagar", grupo: "organizar", entrada: "pdf", varios: false, campos: [PAGINAS("Páginas a apagar")],
    async rodar(a, v, senha) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      const p = lerPaginas(txt(v, "paginas"), total);
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (sem páginas).pdf`, await ed.apagar(a[0].dados, p, senha))], nota: `${p.length} ${p.length === 1 ? "página apagada" : "páginas apagadas"}.` };
    }
  },
  {
    id: "remover-brancas", nome: "Remover páginas em branco", texto: "Acha e tira do PDF as páginas sem nada escrito (comum em arquivos escaneados).", icone: "pdf_apagar", grupo: "organizar", entrada: "pdf", varios: false,
    campos: [{ id: "sensibilidade", tipo: "escolha", rotulo: "O que vale como em branco", padrao: "normal", opcoes: [{ id: "total", nome: "Só totalmente em branco" }, { id: "normal", nome: "Em branco (com pontinhos)" }, { id: "folga", nome: "Quase em branco" }] }],
    async rodar(a, v, senha, progresso) {
      const { acharPaginasEmBranco } = await import("./navegador.ts");
      const brancas = await acharPaginasEmBranco(a[0].dados, String(v.sensibilidade), senha, progresso);
      if (!brancas.length) throw new Error("Não achei páginas em branco neste PDF.");
      const total = await ed.contarPaginas(a[0].dados, senha);
      if (brancas.length >= total) throw new Error("Todas as páginas parecem em branco. Tente a opção \"Só totalmente em branco\".");
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (sem páginas em branco).pdf`, await ed.apagar(a[0].dados, brancas, senha))], nota: `${brancas.length} ${brancas.length === 1 ? "página em branco tirada" : "páginas em branco tiradas"}: ${rotuloDe(brancas)}.` };
    }
  },
  {
    id: "comparar", nome: "Comparar dois PDFs", texto: "Mostra o que mudou no texto entre duas versões de um documento, num relatório em PDF.", icone: "pdf_comparar", grupo: "editar", entrada: "pdf", varios: true, ordenavel: true,
    campos: [],
    async rodar(a, _v, senha, progresso) {
      if (a.length !== 2) throw new Error("Escolha exatamente 2 PDFs: o primeiro é o antigo, o segundo é o novo.");
      const { lerTextoDasPaginas } = await import("./navegador.ts");
      const { compararLinhas, relatorioDaComparacao, resumoDaComparacao } = await import("./comparar.ts");
      const linhas = async (x: ArquivoPdf, base: number) => (await lerTextoDasPaginas(x.dados, senha, (f, t) => progresso(base + f, t * 2))).flatMap((p) => p.linhas.map((l) => ({ pagina: p.pagina, texto: l.texto })));
      const antes = await linhas(a[0], 0), depois = await linhas(a[1], 1);
      if (!antes.length && !depois.length) throw new Error("Não achei texto nesses PDFs (podem ser imagens escaneadas).");
      const d = compararLinhas(antes, depois);
      const r = resumoDaComparacao(d);
      return { saidas: [pdf("Comparação de PDFs.pdf", await relatorioDaComparacao(a[0].nome, a[1].nome, d))], nota: r.tirou + r.novo ? `${r.tirou} linhas só no primeiro e ${r.novo} só no segundo.` : "Os dois PDFs têm o mesmo texto." };
    }
  },
  {
    id: "organizar", nome: "Organizar páginas", texto: "Arraste as páginas para mudar a ordem, ou tire as que não quer.", icone: "pdf_organizar", grupo: "organizar", entrada: "pdf", varios: false,
    campos: [{ id: "ordem", tipo: "texto", rotulo: "Nova ordem (se preferir escrever)", dica: "Exemplo: 3, 1-2, 5 (as que não aparecem saem do arquivo)" }],
    async rodar(a, v, senha) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      const ordem = paginasOuTodas(txt(v, "ordem"), total);
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (organizado).pdf`, await ed.organizar(a[0].dados, ordem.map((origem) => ({ origem, graus: 0 })), senha))] };
    }
  },
  {
    id: "girar", nome: "Girar PDF", texto: "Gira todas as páginas, ou só as que você escolher.", icone: "pdf_girar", grupo: "organizar", entrada: "pdf", varios: false,
    campos: [{ id: "graus", tipo: "escolha", rotulo: "Girar", padrao: "90", opcoes: [{ id: "90", nome: "90° à direita" }, { id: "180", nome: "180°" }, { id: "270", nome: "90° à esquerda" }] }, PAGINAS("Só estas páginas (vazio = todas)")],
    async rodar(a, v, senha) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (girado).pdf`, await ed.girar(a[0].dados, Number(v.graus), paginasOuTodas(txt(v, "paginas"), total), senha))] };
    }
  },
  {
    id: "comprimir", nome: "Comprimir PDF", texto: "Diminui o tamanho do arquivo. Simples mantém tudo; Média e Alta transformam as páginas em imagens.", icone: "pdf_comprimir", grupo: "otimizar", entrada: "pdf", varios: false,
    campos: [{ id: "nivel", tipo: "escolha", rotulo: "Quanto comprimir", padrao: "simples", opcoes: [{ id: "simples", nome: "Simples (sem perder qualidade)" }, { id: "media", nome: "Média" }, { id: "alta", nome: "Alta (menor arquivo)" }] }],
    async rodar(a, v, senha, progresso) {
      const original = a[0].dados.length;
      let dados: Uint8Array;
      if (v.nivel === "simples") dados = (await ed.otimizar(a[0].dados, senha)).dados;
      else { const { comprimirForte } = await import("./navegador.ts"); dados = await comprimirForte(a[0].dados, v.nivel === "alta" ? "alta" : "media", senha, progresso); }
      const menor = dados.length < original;
      const sai = menor ? dados : a[0].dados;
      const pct = Math.round((1 - sai.length / original) * 100);
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (comprimido).pdf`, sai)], nota: menor ? `Ficou ${pct}% menor.` : "Este PDF já está bem compacto: o arquivo original foi mantido." };
    }
  },
  {
    id: "reparar", nome: "Reparar PDF", texto: "Tenta consertar um PDF que não abre ou dá erro.", icone: "pdf_reparar", grupo: "otimizar", entrada: "pdf", varios: false, campos: [],
    async rodar(a, _v, senha) { return { saidas: [pdf(`${semExtensao(a[0].nome)} (reparado).pdf`, await ed.reparar(a[0].dados, senha))] }; }
  },
  {
    id: "imagem-para-pdf", nome: "Imagem para PDF", texto: "Transforma fotos e imagens (JPG, PNG, WebP...) em um PDF, uma por página.", icone: "pdf_de_imagem", grupo: "converter", entrada: "imagem", varios: true, ordenavel: true,
    campos: [
      { id: "pagina", tipo: "escolha", rotulo: "Tamanho da página", padrao: "a4", opcoes: [{ id: "a4", nome: "A4" }, { id: "carta", nome: "Carta" }, { id: "imagem", nome: "Do tamanho da imagem" }] },
      { id: "orientacao", tipo: "escolha", rotulo: "Posição", padrao: "auto", opcoes: [{ id: "auto", nome: "Automática" }, { id: "retrato", nome: "Em pé" }, { id: "paisagem", nome: "Deitada" }], so: (v) => v.pagina !== "imagem" },
      { id: "margem", tipo: "escolha", rotulo: "Margem", padrao: "24", opcoes: [{ id: "0", nome: "Nenhuma" }, { id: "24", nome: "Pequena" }, { id: "48", nome: "Grande" }] }
    ],
    async rodar(a, v, _s, progresso) {
      const { normalizarImagem } = await import("./navegador.ts");
      const imagens = [];
      for (let i = 0; i < a.length; i++) { imagens.push(await normalizarImagem(a[i].dados)); progresso(i + 1, a.length); }
      const dados = await ed.imagensParaPdf(imagens, { pagina: v.pagina as "a4" | "carta" | "imagem", orientacao: v.orientacao as "auto" | "retrato" | "paisagem", margem: Number(v.margem) });
      return { saidas: [pdf(a.length === 1 ? `${semExtensao(a[0].nome)}.pdf` : "Imagens.pdf", dados)] };
    }
  },
  {
    id: "pdf-para-imagem", nome: "PDF para imagem", texto: "Salva cada página do PDF como uma imagem (JPG ou PNG).", icone: "pdf_para_imagem", grupo: "converter", entrada: "pdf", varios: false,
    campos: [
      { id: "formato", tipo: "escolha", rotulo: "Formato", padrao: "jpeg", opcoes: [{ id: "jpeg", nome: "JPG" }, { id: "png", nome: "PNG" }] },
      { id: "escala", tipo: "escolha", rotulo: "Qualidade", padrao: "2", opcoes: [{ id: "1", nome: "Normal (72 ppp)" }, { id: "2", nome: "Boa (144 ppp)" }, { id: "3", nome: "Alta (216 ppp)" }] },
      PAGINAS("Só estas páginas (vazio = todas)")
    ],
    async rodar(a, v, senha, progresso) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      const { paginasComoImagens } = await import("./navegador.ts");
      const fmt = v.formato === "png" ? "png" : "jpeg";
      const lista = await paginasComoImagens(a[0].dados, { escala: Number(v.escala), formato: fmt, paginas: paginasOuTodas(txt(v, "paginas"), total), senha, progresso });
      const base = semExtensao(a[0].nome), ext = fmt === "png" ? "png" : "jpg";
      return { saidas: lista.map((p) => ({ nome: `${base} - página ${p.pagina + 1}.${ext}`, dados: p.dados, mime: `image/${fmt}` })) };
    }
  },
  {
    id: "pdf-para-word", nome: "PDF para Word", texto: "Transforma o texto do PDF em um documento do Word que você pode editar. Imagens e o desenho exato da página não vão.", icone: "pdf_texto", grupo: "converter", entrada: "pdf", varios: false,
    campos: [PAGINAS("Só estas páginas (vazio = todas)")],
    async rodar(a, v, senha, progresso) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      const quais = paginasOuTodas(txt(v, "paginas"), total);
      const { lerTextoDasPaginas } = await import("./navegador.ts");
      const { docxDeTextoDePdf } = await import("./converter.ts");
      const paginas = (await lerTextoDasPaginas(a[0].dados, senha, progresso)).filter((p) => quais.includes(p.pagina));
      const { dados, blocos } = await docxDeTextoDePdf(paginas);
      return { saidas: [{ nome: `${semExtensao(a[0].nome)}.docx`, dados, mime: DOCX }], nota: `${blocos} trechos de texto levados para o Word. Confira títulos e listas.` };
    }
  },
  {
    id: "escaneado-layout", nome: "PDF escaneado para Word e Excel", texto: "Lê um PDF escaneado mantendo o layout: colunas de texto na ordem certa e tabelas com as células no lugar. As tabelas também saem numa planilha. Roda no seu aparelho, sem internet.", icone: "pdf_comparar", grupo: "converter", entrada: "pdf", varios: false,
    campos: [
      { id: "saida", tipo: "escolha", rotulo: "O que você quer", padrao: "os-dois", opcoes: [{ id: "os-dois", nome: "Word e planilha" }, { id: "word", nome: "Só o Word" }, { id: "excel", nome: "Só a planilha" }] },
      { id: "idioma", tipo: "escolha", rotulo: "Idioma do documento", padrao: "por", opcoes: [{ id: "por", nome: "Português" }, { id: "eng", nome: "Inglês" }, { id: "spa", nome: "Espanhol" }] },
      PAGINAS("Só estas páginas (vazio = todas)")
    ],
    async rodar(a, v, senha, progresso) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      const quais = paginasOuTodas(txt(v, "paginas"), total);
      if (quais.length > 60) throw new Error("Escolha até 60 páginas por vez: a leitura de texto é demorada.");
      const { abrirParaLeitura, apagarRetas, cinzaDe } = await import("./navegador.ts");
      const { lerComPosicao } = await import("../scanner/ocrNavegador.ts");
      const { acharRetas, acharTabelas, layoutDaPagina } = await import("./layout.ts");
      const { blocosDoLayout, folhasDoLayout, resumoDoLayout } = await import("./lerComLayout.ts");
      const fonte = await abrirParaLeitura(a[0].dados, senha);
      // as retas são achadas e apagadas antes da leitura (o OCR lê melhor sem as bordas); depois só ficam os números, e a imagem sai da memória
      const retas: ReturnType<typeof acharRetas>[] = [], tamanhos: { largura: number; altura: number }[] = [];
      let lidos;
      try {
        lidos = await lerComPosicao(quais.length, async (i) => {
          const c = await fonte.obter(quais[i]);
          tamanhos[i] = { largura: c.width, altura: c.height };
          retas[i] = acharRetas(cinzaDe(c), c.width, c.height);
          apagarRetas(c, [...retas[i].horizontais, ...retas[i].verticais]);
          return c;
        }, (an) => progresso(Math.max(0, an.pagina - 1) + (an.etapa === "Lendo" ? an.progresso : 0), an.total), true, undefined, String(v.idioma) as "por" | "eng" | "spa", true);
      } finally { fonte.fechar(); }
      const paginas = lidos.map((l, i) => {
        const { largura, altura } = tamanhos[i];
        const tabelas = acharTabelas(retas[i], l.palavras, largura, altura);
        return { pagina: quais[i], palavras: l.palavras, altura, ...layoutDaPagina({ palavras: l.palavras, largura, altura, tabelas }) };
      });
      if (!paginas.some((p) => p.palavras.length)) throw new Error("Não achei texto. Confira se o idioma escolhido é o do documento e se a digitalização está nítida.");
      const nome = semExtensao(a[0].nome), saida = txt(v, "saida");
      const { docxDeBlocos, xlsxDeFolhas } = await import("./converter.ts");
      const saidas: Resultado[] = [];
      if (saida !== "excel") {
        const blocos = blocosDoLayout(paginas).map((b) => b.tipo === "tabela" ? { tipo: "tabela" as const, linhas: b.linhas, paginaNova: b.paginaNova } : b.tipo === "titulo" ? { tipo: "titulo" as const, nivel: b.nivel, texto: b.texto, paginaNova: b.paginaNova } : { tipo: b.tipo, texto: b.texto, paginaNova: b.paginaNova });
        saidas.push({ nome: `${nome}.docx`, dados: await docxDeBlocos(blocos), mime: DOCX });
      }
      if (saida !== "word") {
        const folhas = folhasDoLayout(paginas);
        if (folhas.length) saidas.push({ nome: `${nome}.xlsx`, dados: await xlsxDeFolhas(folhas), mime: XLSX });
        else if (saida === "excel") throw new Error("Não achei tabela nem texto em colunas para levar à planilha.");
      }
      return { saidas, nota: resumoDoLayout(paginas) };
    }
  },
  {
    id: "word-para-pdf", nome: "Word para PDF", texto: "Transforma um documento do Word em PDF. Leva o texto, os títulos, as listas e as tabelas; imagens não entram.", icone: "pdf_doc", grupo: "converter", entrada: "docx", varios: false, campos: [],
    async rodar(a) {
      const { pdfDeDocx } = await import("./converter.ts");
      const r = await pdfDeDocx(a[0].dados);
      return { saidas: [pdf(`${semExtensao(a[0].nome)}.pdf`, r.dados)], nota: r.imagens ? `${r.imagens} imagem(ns) do documento não foram levadas para o PDF.` : undefined };
    }
  },
  {
    id: "pdf-para-excel", nome: "PDF para Excel", texto: "Pega o texto do PDF e organiza em colunas numa planilha (uma aba por página). Funciona melhor em PDFs de tabelas.", icone: "pdf_comparar", grupo: "converter", entrada: "pdf", varios: false,
    campos: [PAGINAS("Só estas páginas (vazio = todas)")],
    async rodar(a, v, senha, progresso) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      const quais = paginasOuTodas(txt(v, "paginas"), total);
      const { lerTextoDasPaginas } = await import("./navegador.ts");
      const { xlsxDeTextoDePdf } = await import("./converter.ts");
      const paginas = (await lerTextoDasPaginas(a[0].dados, senha, progresso)).filter((p) => quais.includes(p.pagina));
      const { dados, abas } = await xlsxDeTextoDePdf(paginas);
      return { saidas: [{ nome: `${semExtensao(a[0].nome)}.xlsx`, dados, mime: XLSX }], nota: `${abas} aba(s) criada(s). Confira as colunas antes de usar os números.` };
    }
  },
  {
    id: "excel-para-pdf", nome: "Excel para PDF", texto: "Transforma uma planilha (xlsx ou csv) em PDF: cada aba vira uma tabela. Fórmulas saem com o resultado.", icone: "pdf_doc", grupo: "converter", entrada: "planilha", varios: false, campos: [],
    async rodar(a) {
      const { abrirPlanilha } = await import("./planilhas.ts");
      const { pdfDePlanilha } = await import("./converter.ts");
      const dados = await pdfDePlanilha(await abrirPlanilha(a[0].nome, a[0].dados));
      return { saidas: [pdf(`${semExtensao(a[0].nome)}.pdf`, dados)] };
    }
  },
  {
    id: "word-para-excel", nome: "Word para Excel", texto: "Leva as tabelas do Word para uma planilha (uma aba por tabela). Se não houver tabelas, cada parágrafo vira uma linha.", icone: "pdf_comparar", grupo: "converter", entrada: "docx", varios: false, campos: [],
    async rodar(a) {
      const { xlsxDeDocx } = await import("./converter.ts");
      const r = await xlsxDeDocx(a[0].dados);
      return { saidas: [{ nome: `${semExtensao(a[0].nome)}.xlsx`, dados: r.dados, mime: XLSX }], nota: r.tabelas ? `${r.tabelas} tabela(s) levada(s).` : "O documento não tem tabelas: o texto foi para uma aba só." };
    }
  },
  {
    id: "excel-para-word", nome: "Excel para Word", texto: "Coloca a planilha em um documento do Word: cada aba vira um título e uma tabela.", icone: "pdf_texto", grupo: "converter", entrada: "planilha", varios: false, campos: [],
    async rodar(a) {
      const { abrirPlanilha } = await import("./planilhas.ts");
      const { docxDePlanilha } = await import("./converter.ts");
      return { saidas: [{ nome: `${semExtensao(a[0].nome)}.docx`, dados: await docxDePlanilha(await abrirPlanilha(a[0].nome, a[0].dados)), mime: DOCX }] };
    }
  },
  {
    id: "assinar", nome: "Assinar PDF", texto: "Desenhe ou digite sua assinatura e toque na página onde ela deve ficar.", icone: "assinatura", grupo: "editar", entrada: "pdf", varios: false,
    campos: [
      { id: "marcas", tipo: "marcas", rotulo: "Onde assinar", ferramentas: ["assinatura", "data", "texto"] },
      { id: "tamanho", tipo: "escolha", rotulo: "Tamanho", padrao: "medio", opcoes: [{ id: "pequeno", nome: "Pequeno" }, { id: "medio", nome: "Médio" }, { id: "grande", nome: "Grande" }] }
    ],
    async rodar(a, v, senha) {
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (assinado).pdf`, await ed.marcarPaginas(a[0].dados, lerEdicao(v.marcas), fatorDoTamanho(v.tamanho), senha))] };
    }
  },
  {
    id: "preencher", nome: "Preencher formulário", texto: "Coloque visto, X, a data de hoje ou um texto em qualquer lugar da página.", icone: "visto", grupo: "editar", entrada: "pdf", varios: false,
    campos: [
      { id: "marcas", tipo: "marcas", rotulo: "O que colocar", ferramentas: ["visto", "xis", "data", "texto"] },
      { id: "tamanho", tipo: "escolha", rotulo: "Tamanho", padrao: "medio", opcoes: [{ id: "pequeno", nome: "Pequeno" }, { id: "medio", nome: "Médio" }, { id: "grande", nome: "Grande" }] }
    ],
    async rodar(a, v, senha) {
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (preenchido).pdf`, await ed.marcarPaginas(a[0].dados, lerEdicao(v.marcas), fatorDoTamanho(v.tamanho), senha))] };
    }
  },
  {
    id: "ocr", nome: "Reconhecer texto (OCR)", texto: "Lê o texto de um PDF escaneado: deixa o PDF pesquisável ou tira só o texto. Roda no seu aparelho.", icone: "pdf_texto", grupo: "editar", entrada: "pdf", varios: false,
    campos: [
      { id: "idioma", tipo: "escolha", rotulo: "Idioma do documento", padrao: "por", opcoes: [{ id: "por", nome: "Português" }, { id: "eng", nome: "Inglês" }, { id: "spa", nome: "Espanhol" }] },
      { id: "saida", tipo: "escolha", rotulo: "O que você quer", padrao: "pdf", opcoes: [{ id: "pdf", nome: "PDF pesquisável" }, { id: "txt", nome: "Só o texto (.txt)" }] },
      PAGINAS("Só estas páginas (vazio = todas)")
    ],
    async rodar(a, v, senha, progresso) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      const quais = paginasOuTodas(txt(v, "paginas"), total);
      if (quais.length > 60) throw new Error("Escolha até 60 páginas por vez: a leitura de texto é demorada.");
      const { abrirParaLeitura } = await import("./navegador.ts");
      const { lerComPosicao } = await import("../scanner/ocrNavegador.ts");
      const { arrumarTexto, juntarPaginas, nomeDoTxt } = await import("../scanner/ocr.ts");
      const fonte = await abrirParaLeitura(a[0].dados, senha);
      const larguras: { largura: number; altura: number }[] = [];
      let lidos;
      try {
        lidos = await lerComPosicao(quais.length, async (i) => { const c = await fonte.obter(quais[i]); larguras[i] = { largura: c.width, altura: c.height }; return c; },
          (an) => progresso(Math.max(0, an.pagina - 1) + (an.etapa === "Lendo" ? an.progresso : 0), an.total), true, undefined, String(v.idioma) as "por" | "eng" | "spa");
      } finally { fonte.fechar(); }
      const nome = semExtensao(a[0].nome);
      if (txt(v, "saida") === "txt") {
        const texto = juntarPaginas(lidos.map((l) => arrumarTexto(l.texto)));
        if (!texto.trim()) throw new Error("Não achei texto. Confira se o idioma escolhido é o do documento.");
        return { saidas: [{ nome: nomeDoTxt(a[0].nome), dados: new TextEncoder().encode(texto), mime: "text/plain" }], nota: "Texto reconhecido. Confira, porque o OCR pode errar em letras apagadas." };
      }
      const r = await ed.tornarPesquisavel(a[0].dados, lidos.map((l, i) => ({ pagina: quais[i], palavras: l.palavras, ...larguras[i] })), senha);
      return { saidas: [pdf(`${nome} (pesquisável).pdf`, r.dados)], nota: `${r.paginas} ${r.paginas === 1 ? "página ficou pesquisável" : "páginas ficaram pesquisáveis"}. Agora dá para buscar e copiar o texto.` };
    }
  },
  {
    id: "marca-dagua", nome: "Marca d'água", texto: "Escreve um texto (como CONFIDENCIAL) no meio das páginas.", icone: "pdf_marca", grupo: "editar", entrada: "pdf", varios: false,
    campos: [
      { id: "texto", tipo: "texto", rotulo: "Texto da marca d'água", dica: "Exemplo: CONFIDENCIAL" },
      { id: "angulo", tipo: "escolha", rotulo: "Posição do texto", padrao: "45", opcoes: [{ id: "45", nome: "Na diagonal" }, { id: "0", nome: "Reto" }] },
      { id: "opacidade", tipo: "escolha", rotulo: "Força", padrao: "0.3", opcoes: [{ id: "0.15", nome: "Suave" }, { id: "0.3", nome: "Média" }, { id: "0.55", nome: "Forte" }] },
      { id: "cor", tipo: "escolha", rotulo: "Cor", padrao: "#6b7280", opcoes: [{ id: "#6b7280", nome: "Cinza" }, { id: "#dc2626", nome: "Vermelho" }, { id: "#1d4ed8", nome: "Azul" }, { id: "#111827", nome: "Preto" }] },
      PAGINAS("Só estas páginas (vazio = todas)")
    ],
    async rodar(a, v, senha) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (marca d'água).pdf`, await ed.marcaDagua(a[0].dados, { texto: txt(v, "texto"), angulo: Number(v.angulo), opacidade: Number(v.opacidade), cor: String(v.cor) }, paginasOuTodas(txt(v, "paginas"), total), senha))] };
    }
  },
  {
    id: "numerar", nome: "Numerar páginas", texto: "Coloca o número em cada página, onde você quiser.", icone: "pdf_numero", grupo: "editar", entrada: "pdf", varios: false,
    campos: [
      { id: "posicao", tipo: "escolha", rotulo: "Onde", padrao: "baixo-centro", opcoes: [{ id: "baixo-centro", nome: "Embaixo, no meio" }, { id: "baixo-direita", nome: "Embaixo, à direita" }, { id: "baixo-esquerda", nome: "Embaixo, à esquerda" }, { id: "cima-centro", nome: "Em cima, no meio" }, { id: "cima-direita", nome: "Em cima, à direita" }, { id: "cima-esquerda", nome: "Em cima, à esquerda" }] },
      { id: "formato", tipo: "escolha", rotulo: "Formato", padrao: "{n}", opcoes: [{ id: "{n}", nome: "1, 2, 3" }, { id: "Página {n}", nome: "Página 1" }, { id: "{n} de {total}", nome: "1 de 10" }, { id: "Página {n} de {total}", nome: "Página 1 de 10" }] },
      { id: "inicio", tipo: "numero", rotulo: "Começar a contar em", min: 0, max: 9999, padrao: 1 },
      { id: "primeira", tipo: "numero", rotulo: "Numerar a partir da página", min: 1, max: 9999, padrao: 1 }
    ],
    async rodar(a, v, senha) {
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (numerado).pdf`, await ed.numerar(a[0].dados, { posicao: v.posicao as ed.PosicaoNumero, formato: String(v.formato), inicio: num(v, "inicio"), primeira: num(v, "primeira") }, senha))] };
    }
  },
  {
    id: "cortar", nome: "Cortar PDF", texto: "Corta as bordas das páginas (em porcentagem de cada lado).", icone: "pdf_cortar", grupo: "editar", entrada: "pdf", varios: false,
    campos: [
      { id: "topo", tipo: "numero", rotulo: "Cortar em cima (%)", min: 0, max: 45, padrao: 5 }, { id: "base", tipo: "numero", rotulo: "Cortar embaixo (%)", min: 0, max: 45, padrao: 5 },
      { id: "esquerda", tipo: "numero", rotulo: "Cortar à esquerda (%)", min: 0, max: 45, padrao: 5 }, { id: "direita", tipo: "numero", rotulo: "Cortar à direita (%)", min: 0, max: 45, padrao: 5 },
      PAGINAS("Só estas páginas (vazio = todas)")
    ],
    async rodar(a, v, senha) {
      const total = await ed.contarPaginas(a[0].dados, senha);
      const m = { topo: num(v, "topo"), base: num(v, "base"), esquerda: num(v, "esquerda"), direita: num(v, "direita") };
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (cortado).pdf`, await ed.cortar(a[0].dados, m, paginasOuTodas(txt(v, "paginas"), total), senha))] };
    }
  },
  {
    id: "informacoes", nome: "Título e autor", texto: "Muda o título, o autor e as palavras-chave guardados no PDF.", icone: "pdf_texto", grupo: "editar", entrada: "pdf", varios: false,
    campos: [{ id: "titulo", tipo: "texto", rotulo: "Título" }, { id: "autor", tipo: "texto", rotulo: "Autor" }, { id: "assunto", tipo: "texto", rotulo: "Assunto" }, { id: "palavras", tipo: "texto", rotulo: "Palavras-chave", dica: "Separe por vírgula" }],
    async rodar(a, v, senha) {
      return { saidas: [pdf(a[0].nome, await ed.trocarInformacoes(a[0].dados, { titulo: txt(v, "titulo"), autor: txt(v, "autor"), assunto: txt(v, "assunto"), palavras: txt(v, "palavras") }, senha))] };
    }
  },
  {
    id: "censurar", nome: "Censurar (tarja preta)", texto: "Esconde de vez o que for sigiloso: arraste sobre o trecho. As páginas viram imagem, então o texto do PDF deixa de ser selecionável.", icone: "pdf_tarja", grupo: "seguranca", entrada: "pdf", varios: false,
    campos: [{ id: "tarjas", tipo: "tarjas", rotulo: "O que esconder" }],
    async rodar(a, v, senha, progresso) {
      const tarjas = lerTarjas(v.tarjas);
      const { censurar } = await import("./navegador.ts");
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (censurado).pdf`, await censurar(a[0].dados, tarjas, senha, progresso))], nota: `${tarjas.length} ${tarjas.length === 1 ? "tarja aplicada" : "tarjas aplicadas"}. Abra o arquivo e confira antes de enviar.` };
    }
  },
  {
    id: "metadados", nome: "Remover metadados", texto: "Apaga de uma vez autor, programa, datas e outros dados escondidos, inclusive o local das fotos em JPEG.", icone: "pdf_limpar", grupo: "seguranca", entrada: "pdf", varios: false, campos: [],
    async rodar(a, _v, senha) {
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (sem metadados).pdf`, await removerMetadados(a[0].dados, senha))], nota: "O nome do arquivo e o que está escrito nas páginas não mudam." };
    }
  },
  {
    id: "achatar", nome: "Achatar PDF", texto: "Junta campos preenchidos, assinaturas e anotações à página, para ninguém mudar ou mover.", icone: "pdf_achatar", grupo: "editar", entrada: "pdf", varios: false, campos: [],
    async rodar(a, _v, senha) {
      const r = await achatar(a[0].dados, senha);
      if (!r.achatados && !r.ficaram) throw new Error("Este PDF não tem campos nem anotações para achatar.");
      const nota = `${r.achatados} ${r.achatados === 1 ? "item achatado" : "itens achatados"}.` + (r.ficaram ? ` ${r.ficaram} não puderam ser achatados e continuam como estavam.` : "");
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (achatado).pdf`, r.dados)], nota };
    }
  },
  {
    id: "por-folha", nome: "Várias páginas por folha", texto: "Coloca 2, 4, 6, 9 ou 16 páginas em cada folha A4, para economizar papel.", icone: "pdf_folha", grupo: "organizar", entrada: "pdf", varios: false,
    campos: [
      { id: "quantas", tipo: "escolha", rotulo: "Páginas por folha", padrao: "2", opcoes: ["2", "4", "6", "9", "16"].map((n) => ({ id: n, nome: n })) },
      { id: "borda", tipo: "sim", rotulo: "Linha em volta de cada página", padrao: true }
    ],
    async rodar(a, v, senha) {
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (${v.quantas} por folha).pdf`, await porFolha(a[0].dados, num(v, "quantas"), v.borda === true, senha))] };
    }
  },
  {
    id: "proteger", nome: "Proteger com senha", texto: "Coloca uma senha no PDF: quem não tiver a senha não consegue abrir.", icone: "pdf_senha", grupo: "seguranca", entrada: "pdf", varios: false,
    campos: [
      { id: "nova", tipo: "senha", rotulo: "Senha", dica: "Pelo menos 4 caracteres. Guarde bem: não dá para recuperar." }, { id: "repetir", tipo: "senha", rotulo: "Repita a senha" },
      { id: "imprimir", tipo: "sim", rotulo: "Permitir imprimir", padrao: true }, { id: "copiar", tipo: "sim", rotulo: "Permitir copiar o texto", padrao: true }, { id: "editar", tipo: "sim", rotulo: "Permitir editar", padrao: false }
    ],
    async rodar(a, v) {
      if (String(v.nova) !== String(v.repetir)) throw new Error("As duas senhas não são iguais.");
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (protegido).pdf`, await ed.proteger(a[0].dados, { senha: String(v.nova), permitirImprimir: v.imprimir === true, permitirCopiar: v.copiar === true, permitirEditar: v.editar === true }))] };
    }
  },
  {
    id: "desbloquear", nome: "Desbloquear PDF", texto: "Tira a senha de um PDF (você precisa saber a senha).", icone: "pdf_abrir", grupo: "seguranca", entrada: "pdf", varios: false,
    campos: [{ id: "atual", tipo: "senha", rotulo: "Senha do PDF" }],
    async rodar(a, v) {
      return { saidas: [pdf(`${semExtensao(a[0].nome)} (sem senha).pdf`, await ed.desbloquear(a[0].dados, String(v.atual)))] };
    }
  }
];

export const ferramentaPorId = (id: string): Ferramenta | undefined => FERRAMENTAS.find((f) => f.id === id);

/** Valores iniciais dos campos. */
export function valoresIniciais(f: Ferramenta): Valores {
  const v: Valores = {};
  for (const c of f.campos) v[c.id] = c.tipo === "sim" ? c.padrao : c.tipo === "senha" ? "" : c.tipo === "texto" ? c.padrao ?? "" : c.tipo === "marcas" || c.tipo === "tarjas" ? "" : c.padrao;
  return v;
}

/** Vários arquivos de saída viram um .zip (nomes repetidos ganham número). */
export async function emZip(arquivos: Resultado[]): Promise<Uint8Array> {
  const z = new JSZip(), usados = new Set<string>();
  for (const a of arquivos) {
    let n = a.nome, i = 2;
    while (usados.has(n)) n = a.nome.replace(/(\.[^.]+)?$/, ` (${i++})$1`);
    usados.add(n); z.file(n, a.dados);
  }
  return z.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
