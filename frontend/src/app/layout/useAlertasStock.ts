import { useCallback, useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { flushSync } from "react-dom";
import { posApi } from "../../shared/api/posApi";
import type { InventarioDiario, Role, Turno } from "../../shared/types";

type Params = {
  inventario: InventarioDiario[] | undefined;
  /** Rol guardado en sesión (se usa en la clave de caché del inventario de arranque). */
  role: Role | null;
  resolvedRole: Role | null;
  turno: Turno | null;
};

/**
 * Alertas de stock bajo del menú del día: qué productos mostrar, cuáles ocultó
 * la caja y el reabastecimiento optimista desde el panel.
 */
export function useAlertasStock({ inventario, role, resolvedRole, turno }: Params) {
  const queryClient = useQueryClient();
  const [showAlerts, setShowAlerts] = useState(false);
  const [dismissedAlerts, setDismissedAlerts] = useState<Record<number, number>>({});
  const [restockQtyByAlert, setRestockQtyByAlert] = useState<Record<number, string>>({});

  const restockM = useMutation({
    mutationFn: ({ id, cantidad }: { id: number; cantidad: number; stockAntes: number }) => posApi.reabastecerInventario(id, cantidad),
    onMutate: (variables) => {
      const prevArranque = queryClient.getQueryData<InventarioDiario[]>(["inventario-arranque-caja", role]);
      const prevVentas = queryClient.getQueryData<InventarioDiario[]>(["inventario-ventas"]);
      queryClient.setQueryData(["inventario-arranque-caja", role], (current: InventarioDiario[] | undefined) =>
        (current || []).map((item) =>
          item.id === variables.id ? { ...item, stockActual: item.stockActual + variables.cantidad, agotado: false } : item
        )
      );
      queryClient.setQueryData(["inventario-ventas"], (current: InventarioDiario[] | undefined) =>
        (current || []).map((item) =>
          item.id === variables.id ? { ...item, stockActual: item.stockActual + variables.cantidad, agotado: false } : item
        )
      );
      return { prevArranque, prevVentas };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(["inventario-arranque-caja", role], (current: InventarioDiario[] | undefined) =>
        (current || []).map((item) => (item.id === updated.id ? updated : item))
      );
      queryClient.setQueryData(["inventario-ventas"], (current: InventarioDiario[] | undefined) =>
        (current || []).map((item) => (item.id === updated.id ? updated : item))
      );
      queryClient.invalidateQueries({ queryKey: ["inventario-arranque-caja"] });
      queryClient.invalidateQueries({ queryKey: ["catalogo-alertas-caja"] });
      queryClient.invalidateQueries({ queryKey: ["inventario-ventas"] });
      queryClient.invalidateQueries({ queryKey: ["catalogo-hoy"] });
    },
    onError: (_error, variables, context) => {
      setDismissedAlerts((prev) => {
        const next = { ...prev };
        delete next[variables.id];
        return next;
      });
      if (context?.prevArranque) {
        queryClient.setQueryData(["inventario-arranque-caja", role], context.prevArranque);
      }
      if (context?.prevVentas) {
        queryClient.setQueryData(["inventario-ventas"], context.prevVentas);
      }
    }
  });

  function hideAlertNow(id: number, stockActual: number) {
    flushSync(() => {
      setDismissedAlerts((prev) => ({ ...prev, [id]: stockActual }));
      setRestockQtyByAlert((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    });
  }

  const lowStockAlerts = (inventario || []).filter((i) => {
    if (i.stockActual > i.stockMinimo) {
      return false;
    }
    const stockWhenDismissed = dismissedAlerts[i.id];
    if (stockWhenDismissed === undefined) {
      return true;
    }
    return i.stockActual < stockWhenDismissed;
  });

  useEffect(() => {
    if (!inventario || Object.keys(dismissedAlerts).length === 0) return;
    // Reinicia ciclo de notificación cuando el stock sube por encima del mínimo.
    // Mantiene "oculto" mientras siga crítico y no baje más que el punto ocultado.
    setDismissedAlerts((prev) => {
      let changed = false;
      const next = { ...prev };
      Object.entries(prev).forEach(([idRaw]) => {
        const id = Number(idRaw);
        const item = inventario.find((i) => i.id === id);
        if (!item || item.stockActual > item.stockMinimo) {
          delete next[id];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [inventario, dismissedAlerts]);

  useEffect(() => {
    // Al cerrar turno se limpia el estado de notificaciones.
    if (resolvedRole !== "CAJA") return;
    if (turno && turno.estado !== "CERRADO") return;
    setShowAlerts(false);
    setDismissedAlerts({});
    setRestockQtyByAlert({});
  }, [resolvedRole, turno]);

  useEffect(() => {
    if (!showAlerts) return;
    if (lowStockAlerts.length > 0) return;
    setShowAlerts(false);
  }, [lowStockAlerts.length, showAlerts]);

  const cerrar = useCallback(() => setShowAlerts(false), []);

  return {
    showAlerts,
    setShowAlerts,
    cerrar,
    setDismissedAlerts,
    restockQtyByAlert,
    setRestockQtyByAlert,
    restockM,
    hideAlertNow,
    lowStockAlerts
  };
}

export type AlertasStockState = ReturnType<typeof useAlertasStock>;
