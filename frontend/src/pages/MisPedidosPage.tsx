import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ClipboardList } from "lucide-react";
import { posApi } from "../shared/api/posApi";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";
import { money, numeroPedido } from "../shared/utils";
import type { VentaMesero } from "../shared/types";
import { DesglosePago } from "./meseros/DesglosePago";
import { horaVenta, tipoPago } from "./meseros/pagoMesero";

function EstadoPedido({ venta }: { venta: VentaMesero }) {
  if (venta.estado === "ANULADA") return <span className="badge-danger">Anulada</span>;
  if (venta.estadoEntregaCaja === "ENTREGADO") return <span className="badge-success">Confirmado</span>;
  return <span className="badge-warning">Por confirmar</span>;
}

/** El mesero ve sus ventas del turno y cuánto le falta entregar o que la caja verifique. */
export function MisPedidosPage() {
  const pedidosQ = useQuery({
    queryKey: ["mis-pedidos"],
    queryFn: () => posApi.getMisPedidos(),
    refetchInterval: 30_000,
    retry: false
  });
  const data = pedidosQ.data;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold text-pos-forest">Mis pedidos</h1>
        <p className="text-sm text-pos-muted">Tus ventas del turno. La caja confirma el efectivo y las transferencias.</p>
      </header>

      {pedidosQ.isLoading ? (
        <LoadingState label="Cargando tus pedidos…" />
      ) : pedidosQ.isError && !data ? (
        <ErrorState error={pedidosQ.error} />
      ) : data ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="card p-3">
              <p className="text-xs text-pos-muted">Por entregar en efectivo</p>
              <p className="text-xl font-semibold tabular-nums text-pos-forest">{money.format(data.efectivoPorEntregar)}</p>
            </div>
            <div className="card bg-pos-infoSoft p-3">
              <p className="text-xs text-pos-info">Transferencias por verificar</p>
              <p className="text-xl font-semibold tabular-nums text-pos-info">{money.format(data.transferenciaPorVerificar)}</p>
            </div>
          </div>

          {data.ventas.length === 0 ? (
            <section className="card p-4">
              <EmptyState
                icon={ClipboardList}
                message="Aún no registras ventas en este turno."
                action={
                  <Link to="/ventas" className="btn-primary inline-flex min-h-[44px] items-center">
                    Ir a ventas
                  </Link>
                }
              />
            </section>
          ) : (
            <ul className="card divide-y divide-pos-border p-0">
              {data.ventas.map((venta) => (
                <li key={venta.id} className="flex flex-col gap-2 p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm">
                      <span className="font-semibold">#{numeroPedido(venta)}</span>{" "}
                      <span className="text-pos-muted">{horaVenta(venta.fecha)}</span>
                      {venta.paraLlevar && <span className="badge-neutral ml-2">Para llevar</span>}
                    </span>
                    <span className="font-semibold tabular-nums">{money.format(venta.total)}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-1 text-sm">
                      <span className="font-medium">{tipoPago(venta)}</span>
                      <DesglosePago venta={venta} />
                    </span>
                    <EstadoPedido venta={venta} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  );
}
