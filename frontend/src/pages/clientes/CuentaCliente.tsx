import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Phone, Wallet } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { Aviso } from "../../shared/Aviso";
import { ErrorState, LoadingState } from "../../shared/EstadosVista";
import type { AbonoFiado, Cliente, ClienteDetalle } from "../../shared/types";
import { ETIQUETA_METODO, money, numeroPedido } from "../../shared/utils";
import { abonadoDespues, fechaLarga, haceCuanto, type RegistroFiado } from "./cuenta";

const ABONOS_VISIBLES = 5;

export type PropsCuenta = {
  cliente: Pick<Cliente, "id" | "nombre" | "telefono">;
  aviso: string | null;
  onAbonar: () => void;
  onAnular: (registro: RegistroFiado) => void;
};

/** Cuenta de un cliente: lo que debe, pedido por pedido, y lo que ha abonado. El título lo pone quien la usa. */
export function CuentaCliente({ cliente, aviso, onAbonar, onAnular }: PropsCuenta) {
  const cuentaQ = useQuery({ queryKey: ["cliente-detalle", cliente.id], queryFn: () => posApi.getClienteById(cliente.id) });

  return (
    <>
      <a
        href={`tel:${cliente.telefono}`}
        className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm tabular-nums text-pos-text/80 hover:bg-pos-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest"
        aria-label={`Llamar a ${cliente.nombre}, ${cliente.telefono}`}
      >
        <Phone size={18} aria-hidden="true" />
        {cliente.telefono}
      </a>
      {/* Sin envoltorio: así queda fijo arriba aunque la cuenta esté desplazada */}
      {aviso && <Aviso mensaje={aviso} className="-top-3 mt-2" />}
      {cuentaQ.isLoading && <LoadingState className="mt-3" label="Cargando cuenta…" rows={4} />}
      {cuentaQ.isError && (
        <div className="mt-3 space-y-2">
          <ErrorState error={cuentaQ.error} />
          <button type="button" className="btn-ghost min-h-11 w-full" onClick={() => cuentaQ.refetch()} aria-busy={cuentaQ.isFetching} disabled={cuentaQ.isFetching}>
            {cuentaQ.isFetching ? "Cargando…" : "Reintentar"}
          </button>
        </div>
      )}
      {cuentaQ.data && <Cuenta cuenta={cuentaQ.data} onAbonar={onAbonar} onAnular={onAnular} />}
    </>
  );
}

function Cuenta({ cuenta, onAbonar, onAnular }: { cuenta: ClienteDetalle; onAbonar: () => void; onAnular: (r: RegistroFiado) => void }) {
  const [todos, setTodos] = useState(false);
  const abonos = todos ? cuenta.abonos : cuenta.abonos.slice(0, ABONOS_VISIBLES);
  const debe = cuenta.deudaTotal > 0;
  // Lo que no se puede anular y no es por tener abonos: es de un turno cerrado
  const hayDeOtroTurno =
    cuenta.ventasPendientes.some((v) => !cuenta.ventasAnulables.includes(v.id) && abonadoDespues(v) <= 0) ||
    cuenta.abonos.some((a) => !a.anulable && !a.inicial && !a.fechaAnulacion);

  return (
    <div className="mt-2 animate-aparecer space-y-5">
      <div className={`flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between ${debe ? "bg-pos-dangerSoft" : "bg-pos-accentSoft"}`}>
        {debe ? (
          <div>
            <p className="text-sm">Debe</p>
            <p className="text-3xl font-bold tabular-nums text-pos-danger">{money.format(cuenta.deudaTotal)}</p>
          </div>
        ) : (
          <p className="font-semibold text-pos-forest">Está al día, no debe nada.</p>
        )}
        {debe && (
          <button type="button" className="btn-primary min-h-11" onClick={onAbonar}>
            <Wallet size={18} aria-hidden="true" />
            Registrar abono
          </button>
        )}
      </div>

      {cuenta.ventasPendientes.length > 0 && (
        <section aria-labelledby="titulo-pendientes">
          <h3 id="titulo-pendientes" className="font-semibold">
            Pedidos sin pagar
          </h3>
          <ul className="mt-1 divide-y divide-pos-border border-y border-pos-border text-sm">
            {cuenta.ventasPendientes.map((v) => {
              const saldo = Number(v.saldoPendiente ?? 0);
              return (
                <li key={v.id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">Pedido #{numeroPedido(v)}</p>
                    {/* `productosPorVenta` falta si el backend aún no se ha actualizado */}
                    {(cuenta.productosPorVenta?.[v.id] ?? []).map((p, i) => (
                      <p key={i} className="break-words">
                        <span className="font-semibold tabular-nums text-pos-forest">{p.cantidad}×</span> {p.nombre}
                      </p>
                    ))}
                    <p className="mt-0.5 text-xs text-pos-text/80">
                      {fechaLarga(v.fecha)} · <span className="whitespace-nowrap">{haceCuanto(v.fecha)}</span>
                    </p>
                    {abonadoDespues(v) > 0 && <p className="text-xs text-pos-text/80">Ya tiene abonos: para anularlo, anúlalos antes</p>}
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-base font-semibold text-pos-danger">{money.format(saldo)}</p>
                    {saldo < v.total && <p className="text-xs text-pos-text/80">de {money.format(v.total)}</p>}
                    {cuenta.ventasAnulables.includes(v.id) && (
                      <BotonAnular etiqueta={`Anular pedido fiado #${numeroPedido(v)}`} onClick={() => onAnular({ tipo: "venta", venta: v })} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="titulo-abonos">
        <h3 id="titulo-abonos" className="font-semibold">
          Abonos
        </h3>
        {cuenta.abonos.length === 0 ? (
          <p className="mt-1 text-sm text-pos-text/80">Aún no ha hecho abonos.</p>
        ) : (
          <ul className="mt-1 divide-y divide-pos-border border-y border-pos-border text-sm">
            {abonos.map((a) => (
              <FilaAbono key={a.id} abono={a} onAnular={() => onAnular({ tipo: "abono", abono: a })} />
            ))}
          </ul>
        )}
        {cuenta.abonos.length > ABONOS_VISIBLES && (
          <button type="button" className="btn-ghost mt-2 min-h-11 w-full" onClick={() => setTodos((t) => !t)}>
            {todos ? "Ver solo los últimos" : `Ver los ${cuenta.abonos.length} abonos`}
          </button>
        )}
      </section>

      {hayDeOtroTurno && (
        <p className="text-xs text-pos-text/80">Aquí solo se anula lo del turno abierto. Lo de turnos anteriores lo anula el administrador.</p>
      )}
    </div>
  );
}

function FilaAbono({ abono: a, onAnular }: { abono: AbonoFiado; onAnular: () => void }) {
  const anulado = !!a.fechaAnulacion;
  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1 break-words">
        <p>
          {ETIQUETA_METODO[a.formaPago]}
          {a.inicial && " · al momento de fiar"}
        </p>
        <p className="text-xs text-pos-text/80">
          {fechaLarga(a.fecha)} · Recibió {a.usuario}
        </p>
        {a.observacion && <p className="text-xs text-pos-text/80">{a.observacion}</p>}
        {anulado && <p className="text-xs font-semibold text-pos-danger">Anulado: {a.motivoAnulacion}</p>}
      </div>
      <div className="shrink-0 text-right">
        <p className={`text-base font-semibold tabular-nums ${anulado ? "text-pos-text/80 line-through" : "text-pos-forest"}`}>{money.format(a.monto)}</p>
        {a.anulable && <BotonAnular etiqueta={`Anular abono de ${money.format(a.monto)}`} onClick={onAnular} />}
      </div>
    </li>
  );
}

function BotonAnular({ etiqueta, onClick }: { etiqueta: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      className="btn -mb-2 -mr-3 min-h-11 px-3 text-pos-danger underline underline-offset-4 hover:bg-pos-dangerSoft"
      onClick={onClick}
    >
      Anular
    </button>
  );
}
