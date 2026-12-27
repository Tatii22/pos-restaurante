import { Trash2 } from "lucide-react";
import { money } from "../../shared/utils";
import { diaLargo, sumarGastos, type Gasto } from "./gasto";

type Props = {
  gastos: Gasto[];
  /** ADMIN: agrupa por día con su total e indica si el gasto fue de caja o administrativo. */
  porDia: boolean;
  /** Sin esta función no se muestra el botón de eliminar. */
  onEliminar?: (gasto: Gasto) => void;
};

function Pago({ gasto }: { gasto: Gasto }) {
  if (gasto.transferencia <= 0) return <>Efectivo</>;
  if (gasto.efectivo <= 0) return <span className="text-pos-info">Transferencia</span>;
  return (
    <>
      Efectivo {money.format(gasto.efectivo)} + <span className="text-pos-info">Transferencia {money.format(gasto.transferencia)}</span>
    </>
  );
}

export function ListaGastos({ gastos, porDia, onEliminar }: Props) {
  const grupos = new Map<string, Gasto[]>();
  for (const g of gastos) {
    const clave = porDia ? g.dia : "";
    grupos.set(clave, [...(grupos.get(clave) ?? []), g]);
  }

  return (
    <div className="space-y-4">
      {[...grupos].map(([dia, lista]) => (
        <section key={dia}>
          {porDia && (
            <h3 className="mb-2 flex items-baseline justify-between gap-3 px-1 text-sm font-semibold">
              <span className="first-letter:uppercase">{diaLargo(dia)}</span>
              <span className="shrink-0 tabular-nums">{money.format(sumarGastos(lista).monto)}</span>
            </h3>
          )}
          <ul className="card divide-y divide-pos-border overflow-clip">
            {lista.map((g) => (
              <li key={`${g.origen}-${g.id}`} className="flex items-center gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold">{g.descripcion}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums text-pos-text/80">
                    {g.hora && <span>{g.hora}</span>}
                    {g.tipo && <span>{g.tipo}</span>}
                    <span>
                      <Pago gasto={g} />
                    </span>
                    {porDia && (
                      <span className={g.origen === "CAJA" ? "badge-success" : "badge-info"}>{g.origen === "CAJA" ? "Caja" : "Administrativo"}</span>
                    )}
                  </p>
                </div>
                <span className="shrink-0 text-base font-bold tabular-nums">{money.format(g.monto)}</span>
                {onEliminar && (
                  <button
                    type="button"
                    className="btn -mr-2 h-11 w-11 shrink-0 p-0 text-pos-danger hover:bg-pos-dangerSoft"
                    aria-label={`Eliminar gasto ${g.descripcion} de ${money.format(g.monto)}`}
                    onClick={() => onEliminar(g)}
                  >
                    <Trash2 size={18} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
