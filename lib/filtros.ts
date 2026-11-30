export type Filtros = {
  dataInicio: string;
  dataFim: string;
  promocao: string;
  curso: string;
  excecaoCurso: string;
  limiteDentro: string;
  inicioPos: string;
  fimPos: string;
};

export const FILTROS_PADRAO: Filtros = {
  dataInicio: "2026-11-26",
  dataFim: "2026-12-04",
  promocao: "%PITCH CIS 253%",
  curso: "%",
  excecaoCurso: "%FAMÍLIA VIEIRA EM ALTO MAR%",
  limiteDentro: "2026-11-29",
  inicioPos: "2026-11-30",
  fimPos: "2026-12-04",
};
