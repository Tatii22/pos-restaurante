import { ChevronDown } from "lucide-react";
import { dineroConSigno } from "./utils";

export type Renglon = {
  id: string | number;
  nombre: string;
  monto: number;
  nota?: string;
  /** Lo que suma este renglón: se despliega al tocarlo. */
  partes?: Renglon[];
};

type Props = {
  entradas: Renglon[];
  gastos: Renglon[];
  entro: number;
  gastado: number;
  sinGastos: string;
  /** Aclaración bajo la ganancia (qué incluye). */
  nota: string;
  /** Aclaración bajo las entradas (p. ej. lo fiado sin cobrar). */
  notaEntradas?: string;
};

/** Cuánto se ganó y cuánto se gastó, renglón por renglón. Se usa en Reportes y en el cierre de turno. */
export function DetalleGanancia({ entradas, gastos, entro, gastado, sinGastos, nota, notaEntradas }: Props) {
  const ganancia = entro - gastado;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <Lista titulo="Cuánto entró" renglones={entradas} total={entro} nota={notaEntradas} />
        <Lista titulo="Cuánto se gastó" renglones={gastos} total={gastado} vacio={sinGastos} />
      </div>
      <p className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl px-4 py-3 ${ganancia < 0 ? "bg-pos-dangerSoft text-pos-dangerDark" : "bg-pos-accentSoft text-pos-forestDark"}`}>
        <span>
          <span className="font-semibold">{ganancia < 0 ? "Pérdida" : "Ganancia"}</span>
          <span className="block text-sm text-pos-text">{nota}</span>
        </span>
        <span className="text-2xl font-bold tabular-nums">{dineroConSigno(ganancia)}</span>
      </p>
    </div>
  );
}

function Lista({ titulo, renglones, total, vacio, nota }: { titulo: string; renglones: Renglon[]; total: number; vacio?: string; nota?: string }) {
  return (
    <section className="card overflow-hidden">
      <h3 className="flex items-baseline justify-between gap-3 border-b border-pos-border px-4 py-3 font-semibold text-pos-forest">
        {titulo}
        <span className="whitespace-nowrap text-lg font-bold tabular-nums">{dineroConSigno(total)}</span>
      </h3>
      {renglones.length === 0 ? (
        <p className="px-4 py-4 text-sm text-pos-text/80">{vacio}</p>
      ) : (
        <ul className="divide-y divide-pos-border text-sm">
          {renglones.map((r) => (
            <li key={r.id}>
              {r.partes ? (
                <details className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 py-2 hover:bg-pos-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pos-forest [&::-webkit-details-marker]:hidden">
                    <Contenido r={r} />
                    <ChevronDown size={18} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <ul className="border-t border-pos-border bg-pos-bg">
                    {r.partes.map((p) => (
                      <li key={p.id} className="flex items-center gap-2 py-2 pl-7 pr-11">
                        <Contenido r={p} suave />
                      </li>
                    ))}
                  </ul>
                </details>
              ) : (
                <div className="flex min-h-12 items-center gap-2 px-4 py-2">
                  <Contenido r={r} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {nota && <p className="border-t border-pos-border px-4 py-3 text-sm tabular-nums text-pos-text/80">{nota}</p>}
    </section>
  );
}

function Contenido({ r, suave }: { r: Renglon; suave?: boolean }) {
  return (
    <>
      <span className="min-w-0 flex-1 break-words">
        {r.nombre}
        {r.nota && <span className="block text-xs tabular-nums text-pos-text/80">{r.nota}</span>}
      </span>
      <span className={`whitespace-nowrap tabular-nums ${suave ? "" : "font-semibold"}`}>{dineroConSigno(r.monto)}</span>
    </>
  );
}
