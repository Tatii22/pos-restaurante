import { money, numeroPedido } from "../../shared/utils";
import type { Venta } from "../../types";
import { estadoClass } from "./estadoDomicilio";

type Props = {
  pedidos: Venta[];
  onVer: (venta: Venta) => void;
};

/** Pedidos del turno: tarjetas en móvil y tabla en pantallas medianas. */
export function ListaDomicilios({ pedidos, onVer }: Props) {
  return (
    <>
      <section className="card p-3 md:hidden">
        <div className="grid gap-2">
          {pedidos.map((v) => (
            <div key={v.id} className="rounded-2xl border border-pos-border bg-gradient-to-br from-pos-card to-pos-bg p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-pos-forest px-2 py-1 text-[11px] font-semibold text-white">
                      #{numeroPedido(v)}
                    </span>
                    <p className="truncate font-semibold">{v.clienteNombre || "Cliente sin nombre"}</p>
                  </div>
                  <p className="mt-1 text-xs text-pos-muted">Pedido domicilio</p>
                </div>
                <span className={`${estadoClass(v.estado)} font-semibold`}>{v.estado}</span>
              </div>

              <div className="mt-3 grid gap-2 rounded-xl bg-pos-card/80 p-3 text-sm">
                <p className="break-words"><span className="text-pos-muted">Dirección:</span> {v.direccion || "-"}</p>
                <p><span className="text-pos-muted">Teléfono:</span> {v.telefono || "-"}</p>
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

      <section className="card hidden overflow-x-auto p-0 md:block">
        <table className="w-full min-w-[720px] table-fixed text-sm">
          <thead>
            <tr>
              <th className="th w-16">N.º</th>
              <th className="th w-36">Cliente</th>
              <th className="th">Dirección</th>
              <th className="th w-32">Teléfono</th>
              <th className="th w-32">Estado</th>
              <th className="th-num w-28">Total</th>
              <th className="th w-24"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {pedidos.map((v) => (
              <tr key={v.id} className="border-t border-pos-border">
                <td className="td font-semibold">#{numeroPedido(v)}</td>
                <td className="td truncate" title={v.clienteNombre || "-"}>{v.clienteNombre || "-"}</td>
                <td className="td truncate" title={v.direccion || "-"}>{v.direccion || "-"}</td>
                <td className="td truncate" title={v.telefono || "-"}>{v.telefono || "-"}</td>
                <td className="td">
                  <span className={`${estadoClass(v.estado)} font-semibold`}>{v.estado}</span>
                </td>
                <td className="td-monto font-semibold">{money.format(v.total)}</td>
                <td className="td whitespace-nowrap">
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
