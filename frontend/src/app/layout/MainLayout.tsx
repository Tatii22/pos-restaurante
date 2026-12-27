import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Outlet, useNavigate } from "react-router-dom";
import { useAuthStore } from "../../shared/store/authStore";
import { useTurnoStore } from "../../shared/store/turnoStore";
import { posApi } from "../../shared/api/posApi";
import { normalizeRole } from "../../shared/utils";
import { useFiadoStore } from "../../shared/store/fiadoStore";
import { AlertasStockPanel } from "./AlertasStockPanel";
import { AperturaTurnoGate } from "./AperturaTurnoGate";
import { AppHeader } from "./AppHeader";
import { FiadosMenu } from "./FiadosMenu";
import { MenuDelDiaSetup } from "./MenuDelDiaSetup";
import { ModalPagarDeuda } from "./ModalPagarDeuda";
import { DespedidaTurno } from "../../pages/turnos/DespedidaTurno";
import { useMeserosPendientes } from "../../pages/meseros/useMeserosPendientes";
import { items } from "./navItems";
import { useAlertasStock } from "./useAlertasStock";
import { useArranqueCaja } from "./useArranqueCaja";
import { usePagoDeuda } from "./usePagoDeuda";

export function MainLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { token, role, username, setAuth, clearAuth } = useAuthStore();
  const { turno, setTurno, clearTurno, turnoCerrado, setTurnoCerrado } = useTurnoStore();
  const { activarModoFiado } = useFiadoStore();
  const [showFiadosMenu, setShowFiadosMenu] = useState(false);
  const cerrarFiados = useCallback(() => setShowFiadosMenu(false), []);

  const sessionQ = useQuery({
    queryKey: ["auth-me-layout", token],
    queryFn: () => posApi.me(),
    enabled: !!token,
    retry: false
  });
  const resolvedRole = sessionQ.data ? normalizeRole(sessionQ.data.roles) : role;
  const isCajaSessionReady = !!token && sessionQ.isSuccess && resolvedRole === "CAJA";

  useEffect(() => {
    if (!token) return;
    if (!sessionQ.data) return;
    const normalized = normalizeRole(sessionQ.data.roles);
    if (normalized !== role || sessionQ.data.username !== username) {
      setAuth({ token, username: sessionQ.data.username, role: normalized });
    }
  }, [token, role, username, sessionQ.data, setAuth]);

  useEffect(() => {
    if (!token) return;
    if (!sessionQ.isError) return;
    clearTurno();
    clearAuth();
    navigate("/login", { replace: true });
  }, [token, sessionQ.isError, clearTurno, clearAuth, navigate]);

  const menu = items.filter((i) => resolvedRole && i.roles.includes(resolvedRole));
  const fiadosEnabled = resolvedRole === "CAJA";

  const turnoActivoQ = useQuery({
    queryKey: ["turno-activo-layout", resolvedRole],
    queryFn: () => posApi.getTurnoActivo(),
    enabled: isCajaSessionReady,
    retry: false
  });

  const inventarioQ = useQuery({
    queryKey: ["inventario-arranque-caja", resolvedRole],
    queryFn: () => posApi.getInventarioDiario(),
    enabled: isCajaSessionReady && !!turno,
    retry: false
  });

  const productosQ = useQuery({
    queryKey: ["productos-arranque-caja", resolvedRole],
    queryFn: () => posApi.getProductos(),
    enabled: isCajaSessionReady
  });

  useEffect(() => {
    if (resolvedRole !== "CAJA") return;
    if (!turnoActivoQ.isSuccess) return;
    if (turnoActivoQ.data) {
      setTurno(turnoActivoQ.data);
      return;
    }
    clearTurno();
  }, [resolvedRole, turnoActivoQ.isSuccess, turnoActivoQ.data, setTurno, clearTurno]);

  const meserosPendientes = useMeserosPendientes(isCajaSessionReady);

  const arranque = useArranqueCaja({ resolvedRole, inventarioQ, productosQ });
  const alertas = useAlertasStock({ inventario: inventarioQ.data, role, resolvedRole, turno });
  const pago = usePagoDeuda({ fiadosEnabled, showFiadosMenu, resolvedRole });

  const hasCajaTurnoActivo = resolvedRole === "CAJA" && !!turno && turno.estado === "ABIERTO";
  const menuChecked = hasCajaTurnoActivo && inventarioQ.isSuccess && arranque.menuActivoQ.isSuccess;
  const menuHasItems = (inventarioQ.data ?? []).length > 0;
  const backendConfirmedNoTurno = turnoActivoQ.isSuccess && !turnoActivoQ.data;
  const needsTurno = resolvedRole === "CAJA" && !turno && backendConfirmedNoTurno;
  const showTurnoModal = needsTurno;
  const needsMenu = hasCajaTurnoActivo && (arranque.menuSetupLocked || (menuChecked && (!menuHasItems || !arranque.menuListo)));
  const verifyingTurno = resolvedRole === "CAJA" && !turnoActivoQ.isSuccess;
  const verifyingMenu = hasCajaTurnoActivo && !arranque.menuSetupLocked && !menuChecked;
  const blockCajaNavigation = !!turnoCerrado || showTurnoModal || needsMenu || verifyingTurno || verifyingMenu;

  function salirTrasCierre() {
    // Sin esto, el próximo ingreso arrancaría con el turno cerrado en caché
    queryClient.removeQueries({ queryKey: ["turno-activo-layout"] });
    clearTurno();
    clearAuth();
    setTurnoCerrado(null);
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-screen overflow-x-clip">
      <AppHeader
        username={sessionQ.data?.nombre ?? username}
        resolvedRole={resolvedRole}
        turno={turno}
        menu={menu}
        fiadosEnabled={fiadosEnabled}
        alertasCount={alertas.lowStockAlerts.length}
        menuBadges={{ "/meseros": meserosPendientes.totalVentas }}
        // Abrir un panel cierra el otro
        onToggleAlerts={() => {
          alertas.setShowAlerts((v) => !v);
          setShowFiadosMenu(false);
        }}
        onToggleFiados={() => {
          setShowFiadosMenu((v) => !v);
          alertas.setShowAlerts(false);
        }}
        alertasAbiertas={alertas.showAlerts}
        fiadosAbierto={showFiadosMenu}
        turnosDisabled={needsTurno || verifyingTurno || verifyingMenu}
        blockNavigation={blockCajaNavigation}
        clearAuth={clearAuth}
      />

      {alertas.showAlerts && resolvedRole === "CAJA" && <AlertasStockPanel alertas={alertas} />}

      {showFiadosMenu && fiadosEnabled && (
        <FiadosMenu
          onClose={cerrarFiados}
          deudores={pago.clientesQ.data}
          onRegistrarVentaFiada={() => {
            activarModoFiado();
            setShowFiadosMenu(false);
            navigate("/ventas");
          }}
          onPagarDeuda={() => {
            setShowFiadosMenu(false);
            pago.abrir();
          }}
          onVerCuentas={() => {
            setShowFiadosMenu(false);
            navigate("/clientes");
          }}
        />
      )}

      {pago.showPagoDeuda && fiadosEnabled && <ModalPagarDeuda pago={pago} />}

      <main className="mx-auto w-full max-w-7xl p-4 md:p-6">
        {verifyingTurno && (
          <div className="grid min-h-[70vh] place-items-center" role="status">
            <p className="text-sm text-pos-muted">Verificando turno activo…</p>
          </div>
        )}
        {verifyingMenu && !verifyingTurno && (
          <div className="grid min-h-[70vh] place-items-center" role="status">
            <p className="text-sm text-pos-muted">Verificando menú del día…</p>
          </div>
        )}
        {turnoCerrado && <DespedidaTurno turno={turnoCerrado} onSalir={salirTrasCierre} />}
        {showTurnoModal && !turnoCerrado && <AperturaTurnoGate arranque={arranque} />}

        {needsMenu && !showTurnoModal && (
          <MenuDelDiaSetup
            arranque={arranque}
            inventarioQ={inventarioQ}
            productosQ={productosQ}
            onFinalizar={() =>
              arranque.marcarListoM.mutate(undefined, {
                onSuccess: () => {
                  queryClient.invalidateQueries({ queryKey: ["catalogo-hoy"] });
                  queryClient.invalidateQueries({ queryKey: ["inventario-ventas"] });
                  queryClient.refetchQueries({ queryKey: ["catalogo-hoy"], type: "active" });
                  queryClient.refetchQueries({ queryKey: ["inventario-ventas"], type: "active" });
                  navigate("/ventas");
                }
              })
            }
          />
        )}

        {!blockCajaNavigation && <Outlet />}
      </main>
    </div>
  );
}
