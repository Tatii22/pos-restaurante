import { money } from "../../shared/utils";
import type { Venta } from "../../types";
import { estadoClass } from "./estadoDomicilio";

type Props = {
  pedidos: Venta[];
  numeracionTurno: Map<number, number>;
  onVer: (venta: Venta) => void;
};

/** Pedidos del turno: tarjetas en móvil y tabla en pantallas medianas. */
export function ListaDomicilios({ pedidos, numeracionTurno, onVer }: Props) {
  return (
    <>
      <section className="card p-3 md:hidden">
        <div className="grid gap-2">
          {pedidos.map((v) => (
            <div key={v.id} className="rounded-2xl border border-pos-border bg-gradient-to-br from-pos-card to-pos-bg p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-pos-text px-2 py-1 text-[11px] font-semibold text-white">
                      #{numeracionTurno.get(v.id) || "-"}
                    </span>
                    <p className="truncate font-semibold">{v.clienteNombre || "Cliente sin nombre"}</p>
                  </div>
                  <p className="mt-1 text-xs text-pos-muted">Pedido domicilio</p>
                </div>
                <span className={`${estadoClass(v.estado)} font-semibold`}>{v.estado}</span>
              </div>

              <div className="mt-3 grid gap-2 rounded-xl bg-pos-card/80 p-3 text-sm">
                <p className="break-words"><span className="text-pos-muted">Direccion:</span> {v.direccion || "-"}</p>
                <p><span className="text-pos-muted">Telefono:</span> {v.telefono || "-"}</p>
                <p className="font-semibold"><span className="font-normal text-pos-muted">Total:</span> {money.format(v.total)}</p>
              </div>

              <div className="mt-3 grid gap-2">
                <button
                  className="btn-soft w-full"
                  onClick={() => onVer(v)}
                >
                  Ver
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card hidden overflow-x-auto md:block">
        <table className="w-full min-w-[680px] table-fixed text-sm">
          <thead>
            <tr className="border-b border-pos-border">
              <th className="w-16 p-3 text-left">N</th>
              <th className="w-32 p-3 text-left">Cliente</th>
              <th className="p-3 text-left">Direccion</th>
              <th className="w-28 p-3 text-left">Telefono</th>
              <th className="w-28 p-3 text-left">Estado</th>
              <th className="w-24 p-3 text-left">Total</th>
              <th className="w-24 p-3 text-left">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {pedidos.map((v) => (
              <tr key={v.id} className="border-b border-pos-border/70">
                <td className="p-3 font-semibold">{numeracionTurno.get(v.id) || "-"}</td>
                <td className="truncate p-3" title={v.clienteNombre || "-"}>{v.clienteNombre || "-"}</td>
                <td className="truncate p-3" title={v.direccion || "-"}>{v.direccion || "-"}</td>
                <td className="truncate p-3" title={v.telefono || "-"}>{v.telefono || "-"}</td>
                <td className="p-3">
                  <span className={`${estadoClass(v.estado)} font-semibold`}>{v.estado}</span>
                </td>
                <td className="p-3">{money.format(v.total)}</td>
                <td className="p-3 whitespace-nowrap">
                  <button className="btn-ghost" onClick={() => onVer(v)}>
                    Ver
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
