import { carregarMetas } from "./google";
import { sfQuery } from "./salesforce";
import type { Filtros } from "./filtros";

export { FILTROS_PADRAO } from "./filtros";
export type { Filtros } from "./filtros";

export type LinhaProduto = {
  produto: string;
  rotulo: string;
  volume: number;
  audiencia: number;
  metaFat: number;
  metaConversao: number;
  metaVendas: number;
  fatDentro: number;
  fatPos: number;
  faturamento: number;
  perfMeta: number;
  conversao: number;
  ticketMedio: number;
};

export type DadosPainel = {
  atualizadoEm: string;
  filtros: Filtros;
  registrosBrutos: number;
  linhas: LinhaProduto[];
  totais: {
    volume: number;
    audiencia: number;
    metaFat: number;
    fatDentro: number;
    fatPos: number;
    faturamento: number;
    perfMeta: number;
    conversao: number;
    ticketMedio: number;
  };
  diario: Array<{ data: string; volume: number; faturamento: number; dentro: number; pos: number }>;
  unidades: Array<{ unidade: string; volume: number; faturamento: number }>;
  cashback: {
    total: number;
    pagamentos: number;
    pedidos: number;
  };
  cashbackDetalhes: CashbackDetalhe[];
  insights: string[];
};

export type CashbackDetalhe = {
  pedidoId: string;
  pedidoNome: string;
  clienteId: string;
  cliente: string;
  data: string;
  valorTotal: number;
  cashback: number;
  outros: number;
  itens: Array<{
    produto: string;
    quantidade: number;
    valor: number;
  }>;
};

const TAXAS: Record<string, number> = {
  CRC: 0.011,
  BRL: 1,
  JPY: 0.032,
  PYG: 0.0009184,
  USD: 5.66,
  AOA: 0.004824561,
  EUR: 6.15,
};

const CURSOS_ENTRADA = [
  "MULHERES EXPERIENCE",
  "BLACK BELT",
  "PROGRAMA DE CRESCIMENTO EMPRESARIAL",
  "MENTOR DE LIDERES",
];

const PRODUTOS = [
  { nome: "LIVRÃO", termos: ["LIVR"], tipo: null, rotulo: "LIVRÃO" },
  { nome: "ME INTEGRAL", termos: ["MULHERES EXPERIENCE"], tipo: "INTEGRAL", rotulo: "ME INTEGRAL" },
  { nome: "ME ENTRADA", termos: ["MULHERES EXPERIENCE"], tipo: "ENTRADA", rotulo: "ME ENTRADA" },
  { nome: "CIS MENTORING", termos: ["CIS MENTORING"], tipo: null, rotulo: "CIS MENTORING" },
  { nome: "MÉTODO CIS GLOBAL", termos: ["GLOBAL", "PASTOR"], tipo: null, rotulo: "MÉTODO CIS GLOBAL" },
  { nome: "REVOLUTION", termos: ["REVOLUTION"], tipo: null, rotulo: "REVOLUTION" },
  { nome: "BB ENTRADA", termos: ["BLACK BELT"], tipo: "ENTRADA", rotulo: "BB ENTRADA" },
  { nome: "BB INTEGRAL", termos: ["BLACK BELT"], tipo: "INTEGRAL", rotulo: "BB INTEGRAL" },
  { nome: "NAVIO FAMILIA VIEIRA", termos: ["FAMILIA VIEIRA EM ALTO MAR"], tipo: null, rotulo: "NAVIO FAMILIA VIEIRA (CABINE)" },
] as const;

type RegistroSF = {
  Id: string;
  Venda__c?: string | null;
  CreatedDate: string;
  Quantidade__c?: number | null;
  Valor__c?: number | null;
  ValorUnitario__c?: number | null;
  Produto__r?: { Name?: string | null } | null;
  Promocao__r?: { Name?: string | null } | null;
  Venda__r?: { Name?: string | null } | null;
  PedidoCispay__r?: {
    Id?: string | null;
    Name?: string | null;
    CreatedDate?: string | null;
    ValorPago__c?: number | null;
    Status__c?: string | null;
    CurrencyIsoCode?: string | null;
    Unidade__r?: { Name?: string | null } | null;
    Cliente__r?: { Id?: string | null; Name?: string | null } | null;
  } | null;
};

type Grupo = {
  idVenda: string;
  venda: string;
  data: string;
  unidade: string;
  curso: string;
  promocao: string;
  status: string;
  valor: number;
  qtd: number;
  periodo: string;
  tipoPagamento: string;
  pitch: string;
};

function normalizar(texto: string): string {
  return (texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
}

function like(valor: string): string {
  const v = (valor || "%").trim().replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  return /[%_]/.test(v) ? `'${v}'` : `'%${v}%'`;
}

function dataUtc(data: string, fimDoDia = false): string {
  const hora = fimDoDia ? "23:59:59" : "00:00:00";
  return new Date(`${data}T${hora}-03:00`).toISOString().replace(".000Z", "Z");
}

function dataBrasilia(iso: string): string {
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

function converterMoeda(valor: number, moeda: string): number {
  const codigo = (moeda ?? "BRL").toString().trim().toUpperCase();
  return valor * (TAXAS[codigo] ?? 1);
}

type RegistroCashbackSF = {
  Id: string;
  Valor__c?: number | null;
  PedidoCispay__r?: {
    Id?: string | null;
    Name?: string | null;
    CreatedDate?: string | null;
    ValorPago__c?: number | null;
    Cliente__r?: { Id?: string | null; Name?: string | null } | null;
  } | null;
};

function montarSoqlCashbackItens(f: Filtros): string {
  return `SELECT Id, Quantidade__c, Valor__c, ValorUnitario__c, Produto__r.Name,
          PedidoCispay__r.Id, PedidoCispay__r.Name, PedidoCispay__r.CreatedDate,
          PedidoCispay__r.ValorPago__c, PedidoCispay__r.Cliente__r.Id, PedidoCispay__r.Cliente__r.Name
          FROM ItemPedidoCispay__c
          WHERE PedidoCispay__c IN (
              SELECT PedidoCispay__c
              FROM FormaPagamentoPedidoCispay__c
              WHERE Name = 'Cashback'
                AND Status__c = 'Pago'
                AND PedidoCispay__r.CreatedDate >= ${dataUtc(f.dataInicio)}
                AND PedidoCispay__r.CreatedDate <= ${dataUtc(f.dataFim, true)}
                AND PedidoCispay__r.Status__c NOT IN ('Cancelado','Pendente')
          )`;
}
function montarSoqlCashback(f: Filtros): string {
  return `SELECT Id, Valor__c, PedidoCispay__r.Id, PedidoCispay__r.Name, PedidoCispay__r.CreatedDate,
                 PedidoCispay__r.ValorPago__c, PedidoCispay__r.Cliente__r.Id, PedidoCispay__r.Cliente__r.Name
          FROM FormaPagamentoPedidoCispay__c
          WHERE Name = 'Cashback'
            AND Status__c = 'Pago'
            AND PedidoCispay__r.CreatedDate >= ${dataUtc(f.dataInicio)}
            AND PedidoCispay__r.CreatedDate <= ${dataUtc(f.dataFim, true)}
            AND PedidoCispay__r.Status__c NOT IN ('Cancelado','Pendente')`;
}

function classificarPeriodo(data: string, filtros: Filtros): string {
  if (data <= filtros.limiteDentro) return "DENTRO DO EVENTO";
  if (data >= filtros.inicioPos && data <= filtros.fimPos) return "POS EVENTO";
  return "FORA DO PERIODO";
}

function definirTipoPagamento(curso: string, valor: number): string {
  const c = normalizar(curso);
  if (c.includes("BLACK BELT")) return valor <= 10000 ? "ENTRADA" : "INTEGRAL";
  if (CURSOS_ENTRADA.some((nome) => c.includes(normalizar(nome))) && valor <= 5000) return "ENTRADA";
  return "INTEGRAL";
}

function montarSoql(f: Filtros): string {
  return `SELECT Id, Venda__c, CreatedDate, Quantidade__c, Valor__c, ValorUnitario__c,
          Produto__r.Name, Promocao__r.Name, Venda__r.Name,
          PedidoCispay__r.Id, PedidoCispay__r.Name, PedidoCispay__r.CreatedDate,
          PedidoCispay__r.ValorPago__c, PedidoCispay__r.Status__c,
          PedidoCispay__r.CurrencyIsoCode, PedidoCispay__r.Unidade__r.Name,
          PedidoCispay__r.Cliente__r.Id, PedidoCispay__r.Cliente__r.Name
          FROM ItemPedidoCispay__c
          WHERE PedidoCispay__r.CreatedDate >= ${dataUtc(f.dataInicio)}
            AND PedidoCispay__r.CreatedDate <= ${dataUtc(f.dataFim, true)}
            AND PedidoCispay__r.Status__c NOT IN ('Cancelado','Pendente')
            AND (NOT Produto__r.Name LIKE '%LIVRO%')
            AND PedidoCispay__r.ValorPago__c != 0
            AND PedidoCispay__r.ValorPago__c != null
            AND (
              (
                Produto__r.Name LIKE ${like(f.curso)}
                AND Promocao__r.Name LIKE ${like(f.promocao)}
                AND (NOT Promocao__r.Name LIKE '%UPGRADE%')
              )
              OR
              (
                Produto__r.Name LIKE ${like(f.excecaoCurso)}
                AND PedidoCispay__r.CreatedDate <= ${dataUtc(f.limiteDentro, true)}
              )
              OR
              (
                Produto__r.Name LIKE ${like(f.excecaoCurso)}
                AND PedidoCispay__r.CreatedDate >= ${dataUtc(f.inicioPos)}
                AND Promocao__r.Name LIKE ${like(f.promocao)}
                AND (NOT Promocao__r.Name LIKE '%UPGRADE%')
              )
            )`;
}

function agrupar(registros: RegistroSF[], filtros: Filtros): Grupo[] {
  const mapa = new Map<string, Grupo>();
  const vistosCabine = new Set<string>();

  for (const r of registros) {
    const pedido = r.PedidoCispay__r ?? {};
    const idVenda = pedido.Id ?? r.Venda__c ?? r.Id;
    const dataIso = r.CreatedDate;
    const data = dataBrasilia(dataIso);
    const curso = r.Produto__r?.Name ?? "";
    const promocao = r.Promocao__r?.Name ?? "";
    const status = pedido.Status__c ?? "";
    const unidade = pedido.Unidade__r?.Name ?? "Não Informado";
    const chave = [idVenda, r.Venda__c ?? "", dataIso, unidade, curso, promocao, status].join("|");
    const valor = converterMoeda(pedido.ValorPago__c ?? 0, pedido.CurrencyIsoCode ?? "BRL");
    const qtd = Number(r.Quantidade__c ?? 0);

    const existente = mapa.get(chave);
    if (existente) {
      existente.valor += valor;
      existente.qtd = Math.max(existente.qtd, qtd);
      continue;
    }
    mapa.set(chave, {
      idVenda,
      venda: r.Venda__c ?? "",
      data: dataIso,
      unidade,
      curso,
      promocao,
      status,
      valor,
      qtd,
      periodo: classificarPeriodo(data, filtros),
      tipoPagamento: definirTipoPagamento(curso, valor),
      pitch: !promocao || normalizar(promocao) === "SEM PROMOCAO" ? "FORA DE PITCH" : "DENTRO DO PITCH",
    });
  }

  const grupos = [...mapa.values()];
  for (const g of grupos) {
    if (normalizar(g.curso).includes(normalizar("FAMILIA VIEIRA EM ALTO MAR"))) {
      const repetido = vistosCabine.has(g.idVenda);
      vistosCabine.add(g.idVenda);
      g.qtd = repetido ? 0 : 1;
    }
  }
  return grupos;
}

const Arred = (n: number) => Math.round(n * 100) / 100;

function corresponde(g: Grupo, p: (typeof PRODUTOS)[number]): boolean {
  return (
    p.termos.some((t) => normalizar(g.curso).includes(normalizar(t))) &&
    (!p.tipo || g.tipoPagamento === p.tipo)
  );
}

export async function gerarPainel(filtros: Filtros): Promise<DadosPainel> {
  const [registros, metas, cashbackRegistros, cashbackItens] = await Promise.all([
    sfQuery<RegistroSF>(montarSoql(filtros)),
    carregarMetas(),
    sfQuery<RegistroCashbackSF>(montarSoqlCashback(filtros)),
    sfQuery<RegistroSF>(montarSoqlCashbackItens(filtros)),
  ]);
  const grupos = agrupar(registros, filtros);

  const pedidosComCashback = new Set<string>();
  let cashbackTotal = 0;
  const cashbackPorPedido = new Map<
    string,
    {
      pedidoNome: string;
      clienteId: string;
      cliente: string;
      data: string;
      valorTotal: number;
      cashback: number;
    }
  >();

  for (const c of cashbackRegistros) {
    const pedido = c.PedidoCispay__r ?? {};
    const idPedido = pedido.Id ?? "";
    const valor = Number(c.Valor__c ?? 0);
    cashbackTotal += valor;
    if (!idPedido) continue;
    pedidosComCashback.add(idPedido);
    const atual =
      cashbackPorPedido.get(idPedido) ??
      {
        pedidoNome: pedido.Name ?? "",
        clienteId: pedido.Cliente__r?.Id ?? "",
        cliente: pedido.Cliente__r?.Name ?? "",
        data: pedido.CreatedDate ?? "",
        valorTotal: Number(pedido.ValorPago__c ?? 0),
        cashback: 0,
      };
    atual.cashback += valor;
    cashbackPorPedido.set(idPedido, atual);
  }

  const cashback = {
    total: Arred(cashbackTotal),
    pagamentos: cashbackRegistros.length,
    pedidos: pedidosComCashback.size,
  };

  // Agrupa os itens por pedido para montar o detalhamento do cashback.
  const itensPorPedido = new Map<string, RegistroSF[]>();
  for (const r of cashbackItens) {
    const idPedido = r.PedidoCispay__r?.Id ?? "";
    if (!idPedido) continue;
    const atual = itensPorPedido.get(idPedido) ?? [];
    atual.push(r);
    itensPorPedido.set(idPedido, atual);
  }

  const cashbackDetalhes: CashbackDetalhe[] = [...cashbackPorPedido.entries()]
    .map(([pedidoId, info]) => {
      const itensBrutos = itensPorPedido.get(pedidoId) ?? [];
      const itensMapa = new Map<string, { produto: string; quantidade: number; valor: number }>();
      for (const item of itensBrutos) {
        const produto = item.Produto__r?.Name ?? "";
        const quantidade = Number(item.Quantidade__c ?? 0);
        const valor =
          Number(item.Valor__c ?? 0) ||
          Number(item.ValorUnitario__c ?? 0) * quantidade;
        const atual = itensMapa.get(produto) ?? { produto, quantidade: 0, valor: 0 };
        atual.quantidade += quantidade;
        atual.valor += valor;
        itensMapa.set(produto, atual);
      }
      const itens = [...itensMapa.values()]
        .sort((a, b) => b.valor - a.valor || a.produto.localeCompare(b.produto))
        .map((i) => ({ ...i, valor: Arred(i.valor) }));
      return {
        pedidoId,
        pedidoNome: info.pedidoNome,
        clienteId: info.clienteId,
        cliente: info.cliente,
        data: info.data,
        valorTotal: Arred(info.valorTotal),
        cashback: Arred(info.cashback),
        outros: Arred(Math.max(0, info.valorTotal - info.cashback)),
        itens,
      };
    })
    .sort((a, b) => b.data.localeCompare(a.data));

  const linhas: LinhaProduto[] = PRODUTOS.map((p) => {
    const meta = metas.find((m) => normalizar(m.produto) === normalizar(p.nome));
    const selecionados = grupos.filter((g) => corresponde(g, p));
    const volume = selecionados.reduce((s, g) => s + g.qtd, 0);
    const fatDentro = selecionados.filter((g) => g.periodo === "DENTRO DO EVENTO").reduce((s, g) => s + g.valor, 0);
    const fatPos = selecionados.filter((g) => g.periodo === "POS EVENTO").reduce((s, g) => s + g.valor, 0);
    const faturamento = fatDentro + fatPos;
    const metaFat = meta?.metaFat ?? 0;
    const audiencia = meta?.audiencia ?? 0;
    return {
      produto: p.nome,
      rotulo: p.rotulo,
      volume,
      audiencia,
      metaFat,
      metaConversao: meta?.metaConversao ?? 0,
      metaVendas: meta?.metaVendas ?? 0,
      fatDentro: Arred(fatDentro),
      fatPos: Arred(fatPos),
      faturamento: Arred(faturamento),
      perfMeta: metaFat ? Math.round((faturamento / metaFat) * 10000) / 100 : 0,
      conversao: audiencia ? Math.round((volume / audiencia) * 10000) / 100 : 0,
      ticketMedio: volume ? Arred(faturamento / volume) : 0,
    };
  });

  const soma = (chave: keyof LinhaProduto) => linhas.reduce((s, l) => s + Number(l[chave]), 0);
  const totalVolume = soma("volume");
  const totalFatDentro = soma("fatDentro");
  const totalFatPos = soma("fatPos");
  const totalFaturamento = soma("faturamento");
  const totalMeta = soma("metaFat");
  // A audiência geral não é a soma das audiências aplicadas por produto.
  // Ela é um valor fixo da planilha (coluna "Aud. Total"), atualmente 11.389.
  const totalAudiencia =
    metas.find((m) => m.audienciaTotal > 0)?.audienciaTotal ?? 11389;

  // Usa somente os grupos que pertencem aos 9 produtos do painel, para que
  // diário, unidades e tabela estejam sempre consistentes com o TOTAL GERAL.
  const gruposPainel = grupos.filter((g) => PRODUTOS.some((p) => corresponde(g, p)));

  const mapaDiario = new Map<string, { volume: number; faturamento: number; dentro: number; pos: number }>();
  for (const g of gruposPainel) {
    const dia = dataBrasilia(g.data);
    const atual = mapaDiario.get(dia) ?? { volume: 0, faturamento: 0, dentro: 0, pos: 0 };
    atual.volume += g.qtd;
    atual.faturamento += g.valor;
    if (g.periodo === "DENTRO DO EVENTO") atual.dentro += g.valor;
    if (g.periodo === "POS EVENTO") atual.pos += g.valor;
    mapaDiario.set(dia, atual);
  }
  const diario = [...mapaDiario.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([data, v]) => ({
      data,
      volume: v.volume,
      faturamento: Arred(v.faturamento),
      dentro: Arred(v.dentro),
      pos: Arred(v.pos),
    }));

  const mapaUnidades = new Map<string, { volume: number; faturamento: number }>();
  for (const g of gruposPainel) {
    const atual = mapaUnidades.get(g.unidade) ?? { volume: 0, faturamento: 0 };
    atual.volume += g.qtd;
    atual.faturamento += g.valor;
    mapaUnidades.set(g.unidade, atual);
  }
  const unidades = [...mapaUnidades.entries()]
    .map(([unidade, v]) => ({ unidade, volume: v.volume, faturamento: Arred(v.faturamento) }))
    .sort((a, b) => b.faturamento - a.faturamento);

  const ranqueados = [...linhas].sort((a, b) => b.faturamento - a.faturamento);
  const lider = ranqueados[0];
  const abaixoMeta = linhas.filter((l) => l.metaFat > 0 && l.perfMeta < 100);
  const insights: string[] = [];
  if (lider && lider.faturamento > 0) {
    insights.push(
      `${lider.rotulo} lidera o faturamento com ${fmtMoeda(lider.faturamento)} (${totalFaturamento ? Math.round(lider.faturamento / totalFaturamento * 100) : 0}% do total).`
    );
  }
  insights.push(
    `Faturamento dentro do evento: ${fmtMoeda(totalFatDentro)}; pós-evento: ${fmtMoeda(totalFatPos)}${totalFaturamento ? ` (${Math.round(totalFatPos / totalFaturamento * 100)}% pós-evento)` : ""}.`
  );
  if (abaixoMeta.length) {
    insights.push(
      `${abaixoMeta.length} ${abaixoMeta.length === 1 ? "produto está" : "produtos estão"} abaixo da meta: ${abaixoMeta.map((l) => l.rotulo).join(", ")}.`
    );
  } else if (totalMeta > 0) {
    insights.push("Todos os produtos com meta atingiram ou superaram 100%.");
  }
  const conversaoGeral = totalAudiencia ? totalVolume / totalAudiencia * 100 : 0;
  insights.push(`Conversão geral: ${conversaoGeral.toFixed(2)}% (${fmtNum(totalVolume)} vendas sobre ${fmtNum(totalAudiencia)} de audiência geral).`);
  if (cashback.total > 0 && totalFaturamento > 0) {
    const percentualCashback = (cashback.total / totalFaturamento) * 100;
    insights.push(
      `Cashback geral: ${fmtMoeda(cashback.total)} (${percentualCashback.toFixed(2)}% do faturamento).`
    );
  }

  return {
    atualizadoEm: new Date().toISOString(),
    filtros,
    registrosBrutos: registros.length,
    linhas,
    totais: {
      volume: totalVolume,
      audiencia: totalAudiencia,
      metaFat: Arred(totalMeta),
      fatDentro: Arred(totalFatDentro),
      fatPos: Arred(totalFatPos),
      faturamento: Arred(totalFaturamento),
      perfMeta: totalMeta ? Math.round(totalFaturamento / totalMeta * 10000) / 100 : 0,
      conversao: Math.round(conversaoGeral * 100) / 100,
      ticketMedio: totalVolume ? Arred(totalFaturamento / totalVolume) : 0,
    },
    diario,
    unidades: unidades.slice(0, 10),
    cashback,
    cashbackDetalhes,
    insights,
  };
}

function fmtNum(n: number) {
  return n.toLocaleString("pt-BR");
}
function fmtMoeda(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}
