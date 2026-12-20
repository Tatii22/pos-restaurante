import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { useTurnoStore } from "../../shared/store/turnoStore";
import type { InventarioDiario, Producto, Role } from "../../shared/types";
import { getErrorMessage } from "../../shared/utils";

type Params = {
  resolvedRole: Role | null;
  inventarioQ: UseQueryResult<InventarioDiario[]>;
  productosQ: UseQueryResult<Producto[]>;
};

/**
 * Inicio de jornada de la caja: abrir turno y armar el menú del día antes de
 * habilitar la navegación.
 */
export function useArranqueCaja({ resolvedRole, inventarioQ, productosQ }: Params) {
  const queryClient = useQueryClient();
  const { turno, setTurno } = useTurnoStore();
  const [montoInicial, setMontoInicial] = useState("");
  const [productoId, setProductoId] = useState<number | "">("");
  const [stockInicial, setStockInicial] = useState("10");
  const [menuSetupLocked, setMenuSetupLocked] = useState(false);

  const openTurnoM = useMutation({
    mutationFn: () => posApi.abrirTurno(Number(montoInicial)),
    onSuccess: (data) => {
      setTurno(data);
      queryClient.setQueryData(["turno-activo-layout", resolvedRole], data);
      setMenuSetupLocked(true);
      queryClient.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      queryClient.invalidateQueries({ queryKey: ["inventario-arranque-caja"] });
      queryClient.invalidateQueries({ queryKey: ["catalogo-alertas-caja"] });
    }
  });

  const addMenuItemM = useMutation({
    mutationFn: async () => {
      try {
        await posApi.crearInventarioDiario(Number(productoId), Number(stockInicial));
      } catch (error) {
        const msg = getErrorMessage(error);
        const lower = msg.toLowerCase();
        if (!lower.includes("no hay men")) {
          throw error;
        }
        await posApi.crearMenuDiario();
        await posApi.crearInventarioDiario(Number(productoId), Number(stockInicial));
      }
    },
    onSuccess: () => {
      setProductoId("");
      setStockInicial("10");
      queryClient.invalidateQueries({ queryKey: ["inventario-arranque-caja"] });
      queryClient.invalidateQueries({ queryKey: ["catalogo-alertas-caja"] });
      queryClient.invalidateQueries({ queryKey: ["catalogo-hoy"] });
      queryClient.invalidateQueries({ queryKey: ["inventario-ventas"] });
    }
  });

  useEffect(() => {
    if (resolvedRole !== "CAJA") return;
    if (!turno) return;
    if (turno.estado !== "ABIERTO") return;
    if (!inventarioQ.isSuccess) return;
    if ((inventarioQ.data ?? []).length > 0) return;
    setMenuSetupLocked(true);
  }, [resolvedRole, turno, inventarioQ.isSuccess, inventarioQ.data, setMenuSetupLocked]);

  useEffect(() => {
    if (resolvedRole === "CAJA" && turno && turno.estado === "ABIERTO") return;
    setMenuSetupLocked(false);
  }, [resolvedRole, turno]);

  const productosDisponiblesMenu = useMemo(() => {
    const inventarioProductoIds = new Set((inventarioQ.data || []).map((i) => i.productoId));
    return (productosQ.data || []).filter(
      (p) => p.activo && p.tipoVenta === "MENU_DIARIO" && !inventarioProductoIds.has(p.id)
    );
  }, [productosQ.data, inventarioQ.data]);
  const montoInicialValido = Number(montoInicial) > 0;

  return {
    montoInicial,
    setMontoInicial,
    montoInicialValido,
    openTurnoM,
    productoId,
    setProductoId,
    stockInicial,
    setStockInicial,
    addMenuItemM,
    menuSetupLocked,
    setMenuSetupLocked,
    productosDisponiblesMenu
  };
}

export type ArranqueCajaState = ReturnType<typeof useArranqueCaja>;
