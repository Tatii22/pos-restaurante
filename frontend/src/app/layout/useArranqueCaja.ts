import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { useTurnoStore } from "../../shared/store/turnoStore";
import type { InventarioDiario, PlatoMenu, Role } from "../../shared/types";

type Params = {
  resolvedRole: Role | null;
  inventarioQ: UseQueryResult<InventarioDiario[]>;
};

/**
 * Inicio de jornada de la caja: abrir turno y armar el menú del día antes de
 * habilitar la navegación.
 */
export function useArranqueCaja({ resolvedRole, inventarioQ }: Params) {
  const queryClient = useQueryClient();
  const { turno, setTurno } = useTurnoStore();
  const [montoInicial, setMontoInicial] = useState("");
  const [menuSetupLocked, setMenuSetupLocked] = useState(false);
  const turnoAbierto = resolvedRole === "CAJA" && !!turno && turno.estado === "ABIERTO";

  // El armado del menú se guarda en el servidor: recargar a mitad no lo da por terminado
  const menuActivoQ = useQuery({
    queryKey: ["menu-dia-activo", turno?.id],
    queryFn: () => posApi.getMenuDiaActivo(),
    enabled: turnoAbierto,
    retry: false
  });
  const menuListo = menuActivoQ.data?.listo === true;

  const armarMenuM = useMutation({
    mutationFn: (platos: PlatoMenu[]) => posApi.armarMenuDia(platos),
    onSuccess: async (menu) => {
      queryClient.invalidateQueries({ queryKey: ["catalogo-alertas-caja"] });
      queryClient.invalidateQueries({ queryKey: ["catalogo-hoy"] });
      queryClient.invalidateQueries({ queryKey: ["inventario-ventas"] });
      // El layout solo deja pasar a Ventas cuando ve los platos
      await queryClient.invalidateQueries({ queryKey: ["inventario-arranque-caja"] });
      queryClient.setQueryData(["menu-dia-activo", turno?.id], menu);
      setMenuSetupLocked(false);
    },
    // Si el admin desactivó un plato mientras tanto, desaparece de la lista
    onError: () => queryClient.invalidateQueries({ queryKey: ["productos-arranque-caja"] })
  });

  const openTurnoM = useMutation({
    mutationFn: () => posApi.abrirTurno(Number(montoInicial)),
    onSuccess: (data) => {
      setTurno(data);
      queryClient.setQueryData(["turno-activo-layout", resolvedRole], data);
      setMenuSetupLocked(true);
      queryClient.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      queryClient.invalidateQueries({ queryKey: ["menu-dia-activo"] });
      queryClient.invalidateQueries({ queryKey: ["inventario-arranque-caja"] });
      queryClient.invalidateQueries({ queryKey: ["catalogo-alertas-caja"] });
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

  const montoInicialValido = Number(montoInicial) > 0;

  return {
    montoInicial,
    setMontoInicial,
    montoInicialValido,
    openTurnoM,
    menuSetupLocked,
    setMenuSetupLocked,
    menuActivoQ,
    /** Hay menú en el servidor y la caja ya pulsó "Empezar a vender". */
    menuListo,
    armarMenuM
  };
}

export type ArranqueCajaState = ReturnType<typeof useArranqueCaja>;
