import { useQuery } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";

export const MESEROS_PENDIENTES_KEY = ["meseros-pendientes"] as const;

/** Ventas de mesero sin confirmar por la caja; se refresca cada 30 s. */
export function useMeserosPendientes(enabled = true) {
  const query = useQuery({
    queryKey: MESEROS_PENDIENTES_KEY,
    queryFn: () => posApi.getMeserosPendientes(),
    enabled,
    refetchInterval: 30_000,
    retry: false
  });
  const totalVentas = (query.data ?? []).reduce((n, m) => n + m.cantidadVentas, 0);
  return { ...query, totalVentas };
}
