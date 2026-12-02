import { JWT } from "google-auth-library";

const ID_PLANILHA = "1qJD2HmyaZwgPKAPMrdluLpHLLL6gDikjHPF6ZUVe6nM";
const ABA_METAS = "PITCH";

export type MetaProduto = {
  produto: string;
  audiencia: number;
  audienciaTotal: number;
  metaFat: number;
  metaConversao: number;
  metaVendas: number;
};

type Credencial = { client_email: string; private_key: string };

let clientCache: JWT | null = null;

function obterClient(): JWT {
  if (clientCache) return clientCache;
  const bruto = process.env.GOOGLE_CREDENTIALS;
  if (!bruto) throw new Error("GOOGLE_CREDENTIALS não configurado na Vercel");
  const cred = JSON.parse(bruto) as Credencial;
  clientCache = new JWT({
    email: cred.client_email,
    key: cred.private_key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });
  return clientCache;
}

export function numeroBrasileiro(valor: unknown): number {
  if (valor === null || valor === undefined) return 0;
  if (typeof valor === "number") return valor;
  let s = String(valor).replace(/R\$/gi, "").trim();
  if (!s || s === "-") return 0;
  if (s.includes(".") && s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (s.includes(",")) s = s.replace(",", ".");
  const n = Number(s.replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

// Replica a regra do script Python: ponto sem vírgula é separador de milhar,
// e valores entre 0 e 1000 representam milhares (ex.: 683.658 => 683.658 reais).
function metaFinanceira(valor: unknown): number {
  if (valor === null || valor === undefined) return 0;
  if (typeof valor === "number") return valor;
  let s = String(valor).replace(/R\$/gi, "").trim();
  if (!s || s === "-") return 0;
  if (s.includes(".") && s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (s.includes(".")) s = s.replace(/\./g, "");
  else if (s.includes(",")) s = s.replace(",", ".");
  let n = Number(s.replace(/[^\d.-]/g, ""));
  if (!Number.isFinite(n)) return 0;
  if (n > 0 && n < 1000) n *= 1000;
  return n;
}

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

let cacheMetas: { dados: MetaProduto[]; expiraEm: number } | null = null;

export async function carregarMetas(): Promise<MetaProduto[]> {
  if (cacheMetas && Date.now() < cacheMetas.expiraEm) return cacheMetas.dados;

  const client = obterClient();
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${ID_PLANILHA}/values/${encodeURIComponent(ABA_METAS)}`;
  const res = await client.request<{ values?: string[][] }>({ url });
  const linhas = res.data.values ?? [];
  if (linhas.length < 2) throw new Error("Aba PITCH da planilha está vazia");

  const cabecalhos = linhas[0].map(normalizar);
  const col = (nome: string) => cabecalhos.findIndex((h) => h === normalizar(nome));
  const iProduto = col("Produto");
  const iAud = col("Aud Aplicada");
  const iAudTotal = col("Aud. Total");
  const iMetaFat = col("Meta Fat ($)");
  const iMetaConv = col("Meta Conversão");
  const iMetaVendas = col("Meta Vendas");

  const dados = linhas
    .slice(1)
    .map((linha) => ({
      produto: String(linha[iProduto] ?? "").trim(),
      audiencia: numeroBrasileiro(linha[iAud]),
      audienciaTotal: numeroBrasileiro(linha[iAudTotal]),
      metaFat: metaFinanceira(linha[iMetaFat]),
      metaConversao: numeroBrasileiro(linha[iMetaConv]),
      metaVendas: numeroBrasileiro(linha[iMetaVendas]),
    }))
    .filter((m) => m.produto);

  cacheMetas = { dados, expiraEm: Date.now() + 60_000 };
  return dados;
}
