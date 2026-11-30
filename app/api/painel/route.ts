import { NextResponse } from "next/server";
import { FILTROS_PADRAO, gerarPainel, type Filtros } from "@/lib/painel";

export async function GET(request: Request) {
  try {
    const p = new URL(request.url).searchParams;
    const filtros = Object.fromEntries(
      (Object.keys(FILTROS_PADRAO) as Array<keyof Filtros>).map((chave) => [
        chave,
        p.get(chave) || FILTROS_PADRAO[chave],
      ])
    ) as unknown as Filtros;

    const dados = await gerarPainel(filtros);
    return NextResponse.json(dados, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (erro) {
    const e = erro as Error & { digest?: string };
    if (e.digest !== "NEXT_PRERENDER_INTERRUPTED") {
      console.error("Erro no Painel de Performance:", erro);
    }
    return NextResponse.json({ erro: e.message }, { status: 500 });
  }
}
