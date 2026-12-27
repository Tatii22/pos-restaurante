import type { Venta } from "../../shared/types";
import { ETIQUETA_METODO, fechaHoraCorta, metodoPagoVenta, money, numeroPedido } from "../../shared/utils";
import { Atendio } from "./Atendio";
import { MenuAccionesVenta } from "./MenuAccionesVenta";
import { ETIQUETA_ESTADO, estadoClass, noSuma, tipoVentaLabel } from "./ventaHistorial";

type Props = {
  ventas: Venta[];
  /** Venta que se está enviando a imprimir, si hay alguna. */
  reimprimiendoId: number | null;
  onDetalle: (venta: Venta) => void;
  onReimprimir: (venta: Venta) => void;
  onAnular: (venta: Venta) => void;
};

function claseTotal(venta: Venta): string {
  return noSuma(venta) ? "text-pos-text/80 line-through" : "text-pos-forest";
}

function Pago({ venta }: { venta: Venta }) {
  const metodo = metodoPagoVenta(venta);
  const clase = metodo === "FIADO" ? "font-semibold text-pos-danger" : metodo === "EFECTIVO" ? "" : "font-semibold text-pos-info";
  return <span className={clase}>{ETIQUETA_METODO[metodo]}</span>;
}

/** Ventas del turno: tarjetas hasta lg y tabla desde ahí. Tocar una venta abre su detalle. */
export function ListaVentas({ ventas, reimprimiendoId, onDetalle, onReimprimir, onAnular }: Props) {
  function menu(venta: Venta) {
    return (
      <MenuAccionesVenta
        etiqueta={`venta #${numeroPedido(venta)}`}
        puedeAnular={venta.estado === "DESPACHADA"}
        reimprimiendo={reimprimiendoId !== null}
        textoReimprimir={reimprimiendoId === venta.id ? "Reimprimiendo…" : "Reimprimir"}
        onDetalle={() => onDetalle(venta)}
        onReimprimir={() => onReimprimir(venta)}
        onAnular={() => onAnular(venta)}
      />
    );
  }

  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2 lg:hidden">
        {ventas.map((venta) => (
          <li key={venta.id} className="card relative flex min-w-0 flex-col p-4 transition hover:bg-pos-bg">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label={`Ver detalle de la venta #${numeroPedido(venta)}`}
                // El ::after cubre la tarjeta: toda ella abre el detalle
                className="min-w-0 text-left after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-pos-forest"
                onClick={() => onDetalle(venta)}
              >
                <span className="text-base font-semibold tabular-nums">#{numeroPedido(venta)}</span>
                <span className="ml-2 whitespace-nowrap text-sm tabular-nums text-pos-text/80">{fechaHoraCorta(venta.fecha)}</span>
              </button>
              <div className="relative z-10 -mr-2 -mt-2 shrink-0">{menu(venta)}</div>
            </div>
            {venta.clienteNombre && <p className="truncate text-sm font-medium">{venta.clienteNombre}</p>}
            <p className="mt-1 text-sm text-pos-text/80">
              {tipoVentaLabel(venta)} · <Pago venta={venta} />
            </p>
            <div className="text-sm text-pos-text/80">
              Atendió: <Atendio venta={venta} />
            </div>
            <div className="mt-auto flex items-center justify-between gap-2 pt-2">
              <span className={estadoClass(venta.estado)}>{ETIQUETA_ESTADO[venta.estado]}</span>
              <span className={`text-lg font-bold tabular-nums ${claseTotal(venta)}`}>{money.format(venta.total)}</span>
            </div>
          </li>
        ))}
      </ul>

      <section className="card hidden overflow-clip lg:block">
        <table className="w-full text-sm">
          <thead className="bg-pos-bg [&_th]:text-pos-text/80">
            <tr>
              <th className="th">Venta</th>
              <th className="th">Cliente</th>
              <th className="th">Atendió</th>
              <th className="th">Tipo</th>
              <th className="th">Pago</th>
              <th className="th">Estado</th>
              <th className="th-num">Total</th>
              <th className="th">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {ventas.map((venta) => (
              <tr
                key={venta.id}
                className="cursor-pointer border-t border-pos-border transition-colors hover:bg-pos-bg"
                onClick={() => onDetalle(venta)}
              >
                <td className="whitespace-nowrap px-4 py-1.5">
                  <button
                    type="button"
                    aria-label={`Ver detalle de la venta #${numeroPedido(venta)}`}
                    className="min-h-11 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDetalle(venta);
                    }}
                  >
                    <span className="block font-semibold tabular-nums">#{numeroPedido(venta)}</span>
                    <span className="block text-xs tabular-nums text-pos-text/80">{fechaHoraCorta(venta.fecha)}</span>
                  </button>
                </td>
                <td className="max-w-[12rem] truncate px-4 py-1.5" title={venta.clienteNombre || undefined}>
                  {venta.clienteNombre || <span className="text-pos-muted">—</span>}
                </td>
                <td className="px-4 py-1.5">
                  <Atendio venta={venta} />
                </td>
                <td className="whitespace-nowrap px-4 py-1.5">{tipoVentaLabel(venta)}</td>
                <td className="px-4 py-1.5">
                  <Pago venta={venta} />
                </td>
                <td className="px-4 py-1.5">
                  <span className={estadoClass(venta.estado)}>{ETIQUETA_ESTADO[venta.estado]}</span>
                </td>
                <td className={`whitespace-nowrap px-4 py-1.5 text-right text-base font-bold tabular-nums ${claseTotal(venta)}`}>
                  {money.format(venta.total)}
                </td>
                <td className="px-2 py-1.5 text-right" onClick={(e) => e.stopPropagation()}>
                  {menu(venta)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
