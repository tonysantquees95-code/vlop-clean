// Atualização interna (padrão da suíte): o app pergunta ao servidor qual é a versão mais nova,
// confere o endereço e o SHA-256, mostra a barra do download e a pessoa toca para instalar.
// Este arquivo só decide se uma versão é confiável e se é mais nova; baixar e instalar é com cada plataforma.

export interface InfoVersao {
  numero: number;
  tag: string;
  notas: string;
  tamanho: number;
  sha256: string;
  url: string;
}

export interface RegrasVersao {
  /** repositórios aceitos (sem o dono), ex.: ["vlop-clean", "Vindex-"] */
  repos: string[];
  /** nomes de arquivo aceitos; sem isto, qualquer instalador (.apk, .exe, .deb, .msi, .AppImage) */
  arquivos?: string[];
  /** sem lista de arquivos, aceitar só .apk (Android) */
  soApk?: boolean;
  /** repositório privado: o servidor entrega um endereço assinado do GitHub (objects.githubusercontent.com) */
  enderecoAssinado?: boolean;
}

export const DONO = "tonysantquees95-code";

/** Só é nova se a instalada for conhecida (build > 0) e a do servidor for maior. */
export const haNovaVersao = (instalada: number, nova: number | null | undefined): boolean =>
  instalada > 0 && typeof nova === "number" && nova > instalada;

/** Confere de novo a cada `horas` (padrão 6) ou se o relógio voltou para trás. */
export const precisaConferir = (ultimo: number, agora: number, horas = 6): boolean =>
  !ultimo || agora < ultimo || agora - ultimo >= horas * 3_600_000;

const ARQUIVO_PADRAO = /\.(apk|exe|deb|msi|appimage)$/i;

/** Únicos endereços assinados que o GitHub usa para entregar arquivo de release. */
export const HOSTS_ASSINADOS = ["objects.githubusercontent.com", "release-assets.githubusercontent.com"];

const decodificar = (x: string): string => {
  try {
    return decodeURIComponent(x);
  } catch {
    return x;
  }
};

/**
 * O endereço é de confiança? Só aceita
 * https://github.com/tonysantquees95-code/<repo aceito>/releases/download/<tag>/<arquivo aceito>
 * ou, quando permitido, o endereço assinado do GitHub (objects/release-assets.githubusercontent.com).
 * No endereço assinado o nome do arquivo vem no parâmetro do download (response-content-disposition ou rscd);
 * quando vem, precisa ser um arquivo aceito. Quem amarra o conteúdo é o SHA-256 obrigatório.
 */
export function enderecoAceito(url: unknown, regras: RegrasVersao): boolean {
  if (typeof url !== "string" || !url.trim()) return false;
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const partes = u.pathname.split("/").filter(Boolean).map(decodificar);
  const ultimo = partes[partes.length - 1] ?? "";
  const aceito = (arquivo: string) =>
    regras.arquivos
      ? regras.arquivos.some((a) => a.toLowerCase() === arquivo.toLowerCase())
      : (regras.soApk ? /\.apk$/i : ARQUIVO_PADRAO).test(arquivo);
  const host = u.hostname.toLowerCase();
  if (regras.enderecoAssinado && HOSTS_ASSINADOS.includes(host)) {
    if (u.hash) return false;
    const nome = /filename\*?=(?:UTF-8'')?"?([^";&]+)/i.exec(decodificar(u.search.replace(/\+/g, "%20")))?.[1]?.trim();
    if (nome) return aceito(nome);
    return ultimo.includes(".") ? aceito(ultimo) : true;
  }
  const [dono, repo, releases, download, tag] = partes;
  const repos = regras.repos.map((r) => r.toLowerCase());
  if (host !== "github.com" || u.search || u.hash || partes.length !== 6) return false;
  if (dono !== DONO || !repos.includes((repo ?? "").toLowerCase())) return false;
  if (releases !== "releases" || download !== "download" || !tag) return false;
  return aceito(ultimo);
}

/** SHA-256 em hexadecimal (64 letras). Sem isso, nada instala. */
export const shaValido = (sha: unknown): boolean => typeof sha === "string" && /^[0-9a-f]{64}$/i.test(sha.trim());

/** Valida o que veio do servidor antes de usar. Sem SHA-256, recusa. */
export function validarVersao(v: unknown, regras: RegrasVersao): InfoVersao | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.numero !== "number" || !Number.isInteger(o.numero) || o.numero <= 0) return null;
  if (typeof o.url !== "string" || typeof o.sha256 !== "string" || !shaValido(o.sha256)) return null;
  if (!enderecoAceito(o.url, regras)) return null;
  return {
    numero: o.numero,
    tag: String(o.tag ?? ""),
    notas: String(o.notas ?? "").slice(0, 600),
    tamanho: Math.max(0, Number(o.tamanho) || 0),
    sha256: o.sha256.trim().toLowerCase(),
    url: o.url.trim(),
  };
}

/** Lê a resposta de /releases/latest do GitHub (plano B quando o servidor não responde). Tag no formato v1.N ou 1.N. */
export function versaoDaRelease(release: unknown, arquivosAceitos: string[], regras: RegrasVersao): InfoVersao | null {
  if (!release || typeof release !== "object") return null;
  const r = release as { tag_name?: string; body?: string; assets?: { name?: string; size?: number; digest?: string; browser_download_url?: string }[] };
  const m = /^v?1\.(\d+)$/.exec(r.tag_name ?? "");
  const arq = (r.assets ?? []).find((a) => arquivosAceitos.includes(a.name ?? ""));
  if (!m || !arq) return null;
  const dig = String(arq.digest ?? "");
  return validarVersao(
    { numero: Number(m[1]), tag: r.tag_name, notas: r.body, tamanho: arq.size, sha256: dig.toLowerCase().startsWith("sha256:") ? dig.slice(7) : "", url: arq.browser_download_url },
    regras,
  );
}

/** Porcentagem para a barra (null = tamanho desconhecido, a barra fica em movimento). */
export const porcentagem = (feitos: number, total: number, pronta = false): number | null =>
  pronta ? 100 : total > 0 ? Math.min(100, Math.max(0, Math.round((feitos / total) * 100))) : null;

/** 1536000 → "1,5 MB" */
export function tamanhoLegivel(bytes: number): string {
  if (!(bytes > 0)) return "0 B";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < u.length - 1) {
    n /= 1024;
    i++;
  }
  return `${i === 0 ? n : n.toFixed(1).replace(".", ",")} ${u[i]}`;
}
