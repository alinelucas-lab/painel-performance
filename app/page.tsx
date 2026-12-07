"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { FILTROS_PADRAO, type Filtros } from "@/lib/filtros";

const COR = {
  fundo: "#F4F6FA",
  primaria: "#000D24",
  secundaria: "#00172D",
  destaque: "#F1C44B",
  ok: "#2B8A3E",
  atencao: "#D9480F",
  texto: "#212529",
  suave: "#6C757D",
  linha: "#E2E8F0",
};

type LinhaProduto = {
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

type Dados = {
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
  cashbackDetalhes: Array<{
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
  }>;
  insights: string[];
};

const num = (n: number) => n.toLocaleString("pt-BR");
const moeda = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const moedaCent = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
const porc = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

function Cartao({
  titulo,
  valor,
  detalhe,
  cor,
  onClick,
}: {
  titulo: string;
  valor: string;
  detalhe: string;
  cor: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`min-w-0 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 ${onClick ? "cursor-pointer transition hover:shadow-md" : ""}`}
      style={{ borderTop: `3px solid ${COR.destaque}` }}
    >
      <div className="truncate text-[10px] font-bold uppercase tracking-wider" style={{ color: COR.suave }}>
        {titulo}
      </div>
      <div className="mt-1 truncate text-2xl font-bold leading-tight" style={{ color: cor }}>
        {valor}
      </div>
      <div className="mt-1 truncate text-[11px]" style={{ color: COR.suave }}>
        {detalhe}
      </div>
    </div>
  );
}

function Campo({
  id,
  label,
  valor,
  onChange,
}: {
  id: string;
  label: string;
  valor: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-[10px] font-bold uppercase tracking-wide" style={{ color: COR.suave }}>
      {label}
      <input
        id={id}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-normal normal-case tracking-normal"
        style={{ color: COR.texto }}
      />
    </label>
  );
}

const ROTULOS_FILTRO: Array<{ chave: keyof Filtros; label: string }> = [
  { chave: "dataInicio", label: "Data início" },
  { chave: "dataFim", label: "Data fim" },
  { chave: "promocao", label: "Promoção (LIKE)" },
  { chave: "curso", label: "Curso (LIKE)" },
  { chave: "excecaoCurso", label: "Curso exceção" },
  { chave: "limiteDentro", label: "Fim 'dentro evento'" },
  { chave: "inicioPos", label: "Início 'pós evento'" },
  { chave: "fimPos", label: "Fim 'pós evento'" },
];

export default function Home() {
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_PADRAO);
  const [aplicados, setAplicados] = useState<Filtros>(FILTROS_PADRAO);
  const [dados, setDados] = useState<Dados | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [cashbackAberto, setCashbackAberto] = useState(false);

  const carregar = useCallback(async (f: Filtros) => {
    setCarregando(true);
    setErro("");
    try {
      const query = new URLSearchParams(
        Object.entries(f).map(([k, v]) => [k, v])
      ).toString();
      const res = await fetch(`/api/painel?${query}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || json.erro) throw new Error(json.erro || `Erro HTTP ${res.status}`);
      setDados(json as Dados);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregar(aplicados);
  }, [aplicados, carregar]);

  const alterar = (chave: keyof Filtros, valor: string) =>
    setFiltros((f) => ({ ...f, [chave]: valor }));

  const atualizado = dados
    ? new Date(dados.atualizadoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })
    : "";

  const ranking = dados
    ? [...dados.linhas].sort((a, b) => b.volume - a.volume).map((l) => ({
        nome: l.rotulo.replace(" (CABINE)", ""),
        volume: l.volume,
        conversao: l.conversao,
      }))
    : [];

  const rosca = dados
    ? [
        { name: "Realizado", value: dados.totais.faturamento },
        { name: "Faltante para a meta", value: Math.max(0, dados.totais.metaFat - dados.totais.faturamento) },
      ]
    : [];

  const cashbackRanking = useMemo(() => {
    if (!dados) return [];

    const mapa = new Map<
      string,
      {
        produto: string;
        quantidade: number;
        cashback: number;
        outros: number;
        total: number;
      }
    >();

    for (const pedido of dados.cashbackDetalhes) {
      const totalItens = pedido.itens.reduce((s, i) => s + i.valor, 0);
      for (const item of pedido.itens) {
        const produto = item.produto || "Não informado";
        const participacao =
          totalItens > 0 ? item.valor / totalItens : 1 / Math.max(1, pedido.itens.length);
        const cashback = pedido.cashback * participacao;
        const outros = pedido.outros * participacao;

        const atual =
          mapa.get(produto) ??
          { produto, quantidade: 0, cashback: 0, outros: 0, total: 0 };
        atual.quantidade += item.quantidade;
        atual.cashback += cashback;
        atual.outros += outros;
        atual.total += cashback + outros;
        mapa.set(produto, atual);
      }
    }

    return [...mapa.values()]
      .map((r) => ({
        ...r,
        cashback: Math.round(r.cashback * 100) / 100,
        outros: Math.round(r.outros * 100) / 100,
        total: Math.round(r.total * 100) / 100,
      }))
      .sort((a, b) => b.cashback - a.cashback);
  }, [dados]);

  return (
    <main className="min-h-screen p-3 md:p-5" style={{ background: COR.fundo, color: COR.texto }}>
      <header
        className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-4 text-white shadow-sm"
        style={{
          background: `linear-gradient(120deg, ${COR.primaria}, ${COR.secundaria})`,
          borderBottom: `4px solid ${COR.destaque}`,
        }}
      >
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="Logo Febracis"
            className="h-14 w-auto rounded-lg object-contain"
            style={{ backgroundColor: COR.primaria }}
          />
          <div>
            <h1 className="text-lg font-bold tracking-wide md:text-2xl">PAINEL FECHAMENTO CIS</h1>
            <p className="text-[11px] text-white/70">Fechamento CIS 253 · São Paulo — dados diretos do Salesforce</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-white/60">Atualizado em</div>
            <div className="text-xs font-semibold">{atualizado || "—"}</div>
          </div>
          <button
            onClick={() => carregar(aplicados)}
            disabled={carregando}
            className="rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-60"
            style={{ background: COR.destaque, color: COR.primaria }}
          >
            {carregando ? "Atualizando..." : "Atualizar agora"}
          </button>
        </div>
      </header>

      {dados && (
        <section
          className="mb-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
          style={{ borderTop: `4px solid ${COR.destaque}` }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wide" style={{ color: COR.primaria }}>
              Análise das vendas
            </h2>
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: COR.destaque }}>
              Resumo executivo
            </span>
          </div>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {dados.insights.map((texto, i) => (
              <li
                key={i}
                className="flex gap-2 rounded-lg px-3 py-2 text-[12px]"
                style={{ background: i % 2 ? "#F8F9FA" : "#EBF8FF" }}
              >
                <span style={{ color: COR.destaque }}>▸</span>
                <span>{texto}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mb-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wide" style={{ color: COR.primaria }}>
            Filtros da consulta
          </h2>
          <div className="flex gap-2">
            <button
              onClick={() => setAplicados(filtros)}
              disabled={carregando}
              className="rounded-lg px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60"
              style={{ background: COR.secundaria }}
            >
              Aplicar filtros
            </button>
            <button
              onClick={() => {
                setFiltros(FILTROS_PADRAO);
                setAplicados(FILTROS_PADRAO);
              }}
              className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
              style={{ color: COR.suave }}
            >
              Restaurar padrão
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
          {ROTULOS_FILTRO.map((f) => (
            <Campo
              key={f.chave}
              id={f.chave}
              label={f.label}
              valor={filtros[f.chave]}
              onChange={(v) => alterar(f.chave, v)}
            />
          ))}
        </div>
        <p className="mt-2 text-[10px]" style={{ color: COR.suave }}>
          Use <b>%</b> como curinga no Salesforce. Ex.: <b>%PITCH CIS 253%</b>. As datas são em horário de Brasília.
        </p>
      </section>

      {erro && (
        <div className="mb-4 rounded-xl border p-4 text-sm" style={{ borderColor: COR.atencao, color: COR.atencao, background: "#FFF5F1" }}>
          <b>Não foi possível carregar o painel:</b> {erro}
        </div>
      )}

      {dados && (
        <>
          <section className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Cartao titulo="Faturamento total" valor={moeda(dados.totais.faturamento)} detalhe="dentro + pós evento" cor={COR.primaria} />
            <Cartao titulo="% da meta" valor={porc(dados.totais.perfMeta)} detalhe={`meta ${moeda(dados.totais.metaFat)}`} cor={dados.totais.perfMeta >= 100 ? COR.ok : COR.atencao} />
            <Cartao titulo="Volume de vendas" valor={num(dados.totais.volume)} detalhe={`${num(dados.registrosBrutos)} itens no Salesforce`} cor={COR.secundaria} />
            <Cartao titulo="Conversão geral" valor={porc(dados.totais.conversao)} detalhe={`audiência geral ${num(dados.totais.audiencia)}`} cor={COR.destaque} />
            <Cartao titulo="Ticket médio" valor={moedaCent(dados.totais.ticketMedio)} detalhe="por venda" cor={COR.suave} />
            <Cartao
              titulo="Cashback geral"
              valor={moeda(dados.cashback.total)}
              detalhe={`${porc(
                dados.totais.faturamento > 0
                  ? (dados.cashback.total / dados.totais.faturamento) * 100
                  : 0
              )} do faturamento · ${num(dados.cashback.pagamentos)} pagamentos`}
              cor={COR.primaria}
              onClick={() => setCashbackAberto(true)}
            />
          </section>

          <section className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
            <div className="overflow-x-auto rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 xl:col-span-2">
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wide" style={{ color: COR.primaria }}>
                Resultado por produto
              </h2>
              <table className="w-full min-w-[860px] text-left text-[11px]">
                <thead>
                  <tr style={{ color: COR.suave }} className="border-b text-[9px] uppercase">
                    {["Produto", "Volume", "Meta Fat", "Fat. dentro", "Fat. pós", "Faturamento", "% Meta", "Conversão"].map((h) => (
                      <th key={h} className="px-2 py-2 text-right first:text-left">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {dados.linhas.map((l) => (
                    <tr key={l.produto} className="border-b border-slate-100">
                      <td className="px-2 py-2 font-semibold">{l.rotulo}</td>
                      <td className="px-2 py-2 text-right font-semibold">{num(l.volume)}</td>
                      <td className="px-2 py-2 text-right">{l.metaFat ? moeda(l.metaFat) : "—"}</td>
                      <td className="px-2 py-2 text-right">{l.fatDentro ? moeda(l.fatDentro) : "—"}</td>
                      <td className="px-2 py-2 text-right">{l.fatPos ? moeda(l.fatPos) : "—"}</td>
                      <td className="px-2 py-2 text-right font-semibold">{moeda(l.faturamento)}</td>
                      <td className="px-2 py-2 text-right font-bold" style={{ color: l.perfMeta >= 100 ? COR.ok : l.metaFat ? COR.atencao : COR.suave }}>
                        {l.metaFat ? porc(l.perfMeta) : "—"}
                      </td>
                      <td className="px-2 py-2 text-right">{porc(l.conversao)}</td>
                    </tr>
                  ))}
                  <tr className="font-bold" style={{ background: "#E2E8F0", color: COR.primaria }}>
                    <td className="px-2 py-2">TOTAL GERAL</td>
                    <td className="px-2 py-2 text-right">{num(dados.totais.volume)}</td>
                    <td className="px-2 py-2 text-right">{moeda(dados.totais.metaFat)}</td>
                    <td className="px-2 py-2 text-right">{moeda(dados.totais.fatDentro)}</td>
                    <td className="px-2 py-2 text-right">{moeda(dados.totais.fatPos)}</td>
                    <td className="px-2 py-2 text-right">{moeda(dados.totais.faturamento)}</td>
                    <td className="px-2 py-2 text-right">{porc(dados.totais.perfMeta)}</td>
                    <td className="px-2 py-2 text-right">{porc(dados.totais.conversao)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <h2 className="mb-1 text-xs font-bold uppercase tracking-wide" style={{ color: COR.primaria }}>
                Performance em faturamento
              </h2>
              <p className="mb-2 text-[10px]" style={{ color: COR.suave }}>Realizado x meta geral</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={rosca} dataKey="value" innerRadius={58} outerRadius={84} startAngle={90} endAngle={-270} stroke="#fff" strokeWidth={3}>
                      {rosca.map((_, i) => <Cell key={i} fill={i === 0 ? COR.destaque : "#E9ECEF"} />)}
                    </Pie>
                    <Tooltip formatter={(v) => moeda(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="-mt-32 mb-20 text-center">
                <div className="text-2xl font-bold" style={{ color: COR.primaria }}>{porc(dados.totais.perfMeta)}</div>
                <div className="text-[10px]" style={{ color: COR.suave }}>da meta</div>
              </div>
              <div className="space-y-2 text-[11px]">
                <div className="flex justify-between rounded-lg px-3 py-2" style={{ background: "#FFF8E1" }}>
                  <span>Realizado</span><b>{moeda(dados.totais.faturamento)}</b>
                </div>
                <div className="flex justify-between rounded-lg px-3 py-2" style={{ background: "#F1F3F5" }}>
                  <span>Meta geral</span><b>{moeda(dados.totais.metaFat)}</b>
                </div>
                <div className="flex justify-between rounded-lg px-3 py-2" style={{ background: "#EBF8FF" }}>
                  <span>Pós evento</span><b>{moeda(dados.totais.fatPos)}</b>
                </div>
              </div>
            </div>
          </section>

          <section className="mb-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wide" style={{ color: COR.primaria }}>
              Ranking: volume de vendas × taxa de conversão
            </h2>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={ranking} margin={{ top: 10, right: 20, left: 0, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="nome" tick={{ fontSize: 9, fontWeight: 700 }} angle={-12} textAnchor="end" />
                  <YAxis yAxisId="vol" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="conv" orientation="right" tick={{ fontSize: 10 }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip formatter={(v, name) => name === "Conversão" ? porc(Number(v)) : num(Number(v))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar yAxisId="vol" dataKey="volume" name="Volume" fill={COR.secundaria} radius={[4, 4, 0, 0]} />
                  <Line yAxisId="conv" type="monotone" dataKey="conversao" name="Conversão" stroke={COR.atencao} strokeWidth={3} dot={{ r: 4 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wide" style={{ color: COR.primaria }}>
                Evolução diária — faturamento e vendas
              </h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={dados.diario} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="data" tick={{ fontSize: 10 }} />
                    <YAxis yAxisId="fat" tickFormatter={(v) => `${Math.round(v / 1000)}k`} tick={{ fontSize: 10 }} />
                    <YAxis yAxisId="vol" orientation="right" tick={{ fontSize: 10 }} />
                    <Tooltip formatter={(v, name) => name === "Vendas" ? num(Number(v)) : moeda(Number(v))} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar yAxisId="fat" dataKey="dentro" name="Dentro do evento" stackId="a" fill={COR.secundaria} />
                    <Bar yAxisId="fat" dataKey="pos" name="Pós evento" stackId="a" fill={COR.destaque} />
                    <Line yAxisId="vol" type="monotone" dataKey="volume" name="Vendas" stroke={COR.atencao} strokeWidth={2} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wide" style={{ color: COR.primaria }}>
                Unidades com maior faturamento
              </h2>
              <div className="max-h-72 overflow-auto">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="border-b text-[9px] uppercase" style={{ color: COR.suave }}>
                      <th className="py-2">Unidade</th>
                      <th className="py-2 text-right">Vendas</th>
                      <th className="py-2 text-right">Faturamento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.unidades.map((u) => (
                      <tr key={u.unidade} className="border-b border-slate-100">
                        <td className="py-2 pr-2 font-semibold">{u.unidade}</td>
                        <td className="py-2 text-right">{num(u.volume)}</td>
                        <td className="py-2 text-right">{moeda(u.faturamento)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

        </>
      )}

      {cashbackAberto && dados && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4"
          onClick={() => setCashbackAberto(false)}
        >
          <div
            className="mt-10 max-h-[80vh] w-full max-w-5xl overflow-auto rounded-xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="sticky top-0 flex items-center justify-between gap-3 px-5 py-4 text-white"
              style={{
                background: `linear-gradient(120deg, ${COR.primaria}, ${COR.secundaria})`,
                borderBottom: `4px solid ${COR.destaque}`,
              }}
            >
              <div>
                <h2 className="text-lg font-bold tracking-wide">Ranking de produtos por cashback</h2>
                <p className="text-[11px] text-white/70">
                  {num(dados.cashback.pagamentos)} pagamentos em {num(dados.cashback.pedidos)} pedidos
                </p>
              </div>
              <button
                onClick={() => setCashbackAberto(false)}
                className="rounded-lg px-3 py-2 text-xs font-bold"
                style={{ background: COR.destaque, color: COR.primaria }}
              >
                Fechar
              </button>
            </div>

            <div className="p-5">
              {cashbackRanking.length === 0 ? (
                <p className="py-8 text-center text-sm" style={{ color: COR.suave }}>
                  Nenhum produto com cashback no período.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-[11px]">
                    <thead>
                      <tr
                        className="border-b text-[9px] uppercase"
                        style={{ color: COR.suave }}
                      >
                        <th className="py-2 pr-2">#</th>
                        <th className="py-2 pr-2">Produto</th>
                        <th className="py-2 text-right">Quantidade</th>
                        <th className="py-2 text-right">Cashback</th>
                        <th className="py-2 text-right">Outros</th>
                        <th className="py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cashbackRanking.map((r, i) => (
                        <tr key={r.produto} className="border-b border-slate-100">
                          <td className="py-2 pr-2 font-bold" style={{ color: COR.suave }}>
                            {i + 1}
                          </td>
                          <td className="py-2 pr-2 font-semibold">{r.produto}</td>
                          <td className="py-2 text-right">{num(r.quantidade)}</td>
                          <td className="py-2 text-right font-bold" style={{ color: COR.primaria }}>
                            {moedaCent(r.cashback)}
                          </td>
                          <td className="py-2 text-right" style={{ color: COR.suave }}>
                            {moedaCent(r.outros)}
                          </td>
                          <td className="py-2 text-right font-semibold">{moedaCent(r.total)}</td>
                        </tr>
                      ))}
                      <tr
                        className="font-bold"
                        style={{ background: "#E2E8F0", color: COR.primaria }}
                      >
                        <td className="px-2 py-2" colSpan={2}>
                          TOTAL
                        </td>
                        <td className="px-2 py-2 text-right">
                          {num(cashbackRanking.reduce((s, r) => s + r.quantidade, 0))}
                        </td>
                        <td className="px-2 py-2 text-right">
                          {moedaCent(cashbackRanking.reduce((s, r) => s + r.cashback, 0))}
                        </td>
                        <td className="px-2 py-2 text-right">
                          {moedaCent(cashbackRanking.reduce((s, r) => s + r.outros, 0))}
                        </td>
                        <td className="px-2 py-2 text-right">
                          {moedaCent(cashbackRanking.reduce((s, r) => s + r.total, 0))}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
