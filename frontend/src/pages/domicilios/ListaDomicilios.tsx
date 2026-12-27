import { useEffect, useState } from "react";
import { Clock, MapPin, Phone } from "lucide-react";
import { fechaHoraCorta, money, numeroPedido } from "../../shared/utils";
import type { Venta } from "../../types";
import { ETIQUETA_ESTADO, estadoClass, noSuma } from "../historial/ventaHistorial";
import { tiempoEspera } from "./filtroDomicilio";

type Props = {
  pedidos: Venta[];
  seleccionadoId: number | null;
  onVer: (venta: Venta) => void;
};

/** Domicilios como tarjetas: tocar una abre su gestión (al lado en escritorio, en un modal en el celular). */
export function ListaDomicilios({ pedidos, seleccionadoId, onVer }: Props) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(reloj);
  }, []);

  return (
    <ul className="grid content-start gap-3 md:grid-cols-2 lg:grid-cols-1">
      {pedidos.map((v) => {
        const seleccionado = v.id === seleccionadoId;
        return (
          <li key={v.id} className="min-w-0">
            <button
              type="button"
              aria-pressed={seleccionado}
              className={`card flex h-full w-full flex-col p-4 text-left text-sm transition hover:bg-pos-bg active:bg-pos-accentSoft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest ${
                seleccionado ? "lg:border-pos-forest lg:ring-1 lg:ring-pos-forest" : ""
              }`}
              onClick={() => onVer(v)}
            >
              <span className="flex w-full items-start justify-between gap-2">
                <span className="min-w-0 break-words text-base font-semibold">
                  <span className="tabular-nums text-pos-forest">#{numeroPedido(v)}</span> {v.clienteNombre || "Cliente sin nombre"}
                </span>
                <span className="flex shrink-0 flex-wrap justify-end gap-1">
                  {v.condicionPago === "FIADO" && <span className="badge-danger">Fiado</span>}
                  <span className={estadoClass(v.estado)}>{ETIQUETA_ESTADO[v.estado]}</span>
                </span>
              </span>
              <span className="mt-2 flex items-start gap-2">
                <MapPin size={18} aria-hidden="true" className="shrink-0 text-pos-forest" />
                <span className="min-w-0 break-words">{v.direccion || "Sin dirección"}</span>
              </span>
              {v.telefono && (
                <span className="mt-1 flex items-center gap-2 text-pos-text/80">
                  <Phone size={18} aria-hidden="true" className="shrink-0" />
                  <span className="tabular-nums">{v.telefono}</span>
                </span>
              )}
              <span className="mt-auto flex w-full items-end justify-between gap-2 pt-2">
                <span className="flex items-center gap-2 tabular-nums text-pos-text/80">
                  <Clock size={18} aria-hidden="true" className="shrink-0" />
                  {v.estado === "EN_PROCESO" ? tiempoEspera(v.fecha, ahora) : fechaHoraCorta(v.fecha)}
                </span>
                <span className={`text-lg font-bold tabular-nums ${noSuma(v) ? "text-pos-text/80 line-through" : "text-pos-forest"}`}>
                  {money.format(v.total)}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
