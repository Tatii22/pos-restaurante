import {
  Bell,
  Boxes,
  HandCoins,
  History,
  LayoutDashboard,
  LogOut,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  X
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import clsx from "clsx";
import { flushSync } from "react-dom";
import { useAuthStore } from "../../shared/store/authStore";
import type { Cliente, Role } from "../../shared/types";
import { useTurnoStore } from "../../shared/store/turnoStore";
import { posApi } from "../../shared/api/posApi";
import { formatCurrencyInput, getErrorMessage, getErrorMessageExcept, getFieldError, money, normalizeRole, parseCurrencyInput } from "../../shared/utils";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../../shared/EstadosVista";
import { useFiadoStore } from "../../shared/store/fiadoStore";

type MenuItem = {
  to: string;
  label: string;
  roles: Role[];
  icon: JSX.Element;
};

const items: MenuItem[] = [
  { to: "/dashboard", label: "Dashboard", roles: ["ADMIN"], icon: <LayoutDashboard size={16} /> },
  { to: "/ventas", label: "Ventas", roles: ["CAJA", "DOMI"], icon: <ShoppingCart size={16} /> },
  { to: "/historial", label: "Historial", roles: ["CAJA"], icon: <History size={16} /> },
  { to: "/domicilios", label: "Domicilios", roles: ["CAJA", "DOMI"], icon: <Truck size={16} /> },
  { to: "/gastos", label: "Gastos", roles: ["CAJA", "ADMIN"], icon: <Wallet size={16} /> },
  { to: "/reportes", label: "Reportes", roles: ["ADMIN"], icon: <LayoutDashboard size={16} /> },
  { to: "/clientes", label: "Clientes", roles: ["ADMIN"], icon: <HandCoins size={16} /> },
  { to: "/categorias", label: "Categorias", roles: ["ADMIN"], icon: <Boxes size={16} /> },
  { to: "/productos", label: "Productos", roles: ["ADMIN"], icon: <LayoutDashboard size={16} /> },
  { to: "/usuarios", label: "Usuarios", roles: ["ADMIN"], icon: <Users size={16} /> },
  { to: "/configuracion", label: "Configuración", roles: ["ADMIN"], icon: <Settings size={16} /> }
];

export function MainLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { token, role, username, setAuth, clearAuth } = useAuthStore();
  const { turno, setTurno, clearTurno } = useTurnoStore();
  const { activarModoFiado } = useFiadoStore();
  const [showAlerts, setShowAlerts] = useState(false);
  const [showFiadosMenu, setShowFiadosMenu] = useState(false);
  const [showPagoDeuda, setShowPagoDeuda] = useState(false);
  const [selectedClienteId, setSelectedClienteId] = useState<number | null>(null);
  const [abonoEfectivo, setAbonoEfectivo] = useState("0");
  const [abonoTransferencia, setAbonoTransferencia] = useState("0");
  const [abonoObservacion, setAbonoObservacion] = useState("");
  const [activeDebtField, setActiveDebtField] = useState<"TRANSFERENCIA" | "EFECTIVO">("EFECTIVO");

  const [montoInicial, setMontoInicial] = useState("");
  const [productoId, setProductoId] = useState<number | "">("");
  const [stockInicial, setStockInicial] = useState("10");
  const [menuSetupLocked, setMenuSetupLocked] = useState(false);
  const [dismissedAlerts, setDismissedAlerts] = useState<Record<number, number>>({});
  const [restockQtyByAlert, setRestockQtyByAlert] = useState<Record<number, string>>({});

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

  const restockM = useMutation({
    mutationFn: ({ id, cantidad }: { id: number; cantidad: number; stockAntes: number }) => posApi.reabastecerInventario(id, cantidad),
    onMutate: (variables) => {
      const prevArranque = queryClient.getQueryData<typeof inventarioQ.data>(["inventario-arranque-caja", role]);
      const prevVentas = queryClient.getQueryData<typeof inventarioQ.data>(["inventario-ventas"]);
      queryClient.setQueryData(["inventario-arranque-caja", role], (current: typeof inventarioQ.data) =>
        (current || []).map((item) =>
          item.id === variables.id ? { ...item, stockActual: item.stockActual + variables.cantidad, agotado: false } : item
        )
      );
      queryClient.setQueryData(["inventario-ventas"], (current: typeof inventarioQ.data) =>
        (current || []).map((item) =>
          item.id === variables.id ? { ...item, stockActual: item.stockActual + variables.cantidad, agotado: false } : item
        )
      );
      return { prevArranque, prevVentas };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(["inventario-arranque-caja", role], (current: typeof inventarioQ.data) =>
        (current || []).map((item) => (item.id === updated.id ? updated : item))
      );
      queryClient.setQueryData(["inventario-ventas"], (current: typeof inventarioQ.data) =>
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

  useEffect(() => {
    if (resolvedRole !== "CAJA") return;
    if (!turnoActivoQ.isSuccess) return;
    if (turnoActivoQ.data) {
      setTurno(turnoActivoQ.data);
      return;
    }
    clearTurno();
  }, [resolvedRole, turnoActivoQ.isSuccess, turnoActivoQ.data, setTurno, clearTurno]);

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

  const turnoClass =
    turno?.estado === "ABIERTO"
      ? "bg-pos-accentSoft text-pos-forest"
      : "bg-pos-dangerSoft text-pos-danger";

  const lowStockAlerts = (inventarioQ.data || []).filter((i) => {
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
    if (!inventarioQ.data || Object.keys(dismissedAlerts).length === 0) return;
    // Reinicia ciclo de notificación cuando el stock sube por encima del mínimo.
    // Mantiene "oculto" mientras siga crítico y no baje más que el punto ocultado.
    setDismissedAlerts((prev) => {
      let changed = false;
      const next = { ...prev };
      Object.entries(prev).forEach(([idRaw]) => {
        const id = Number(idRaw);
        const item = inventarioQ.data.find((i) => i.id === id);
        if (!item || item.stockActual > item.stockMinimo) {
          delete next[id];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [inventarioQ.data, dismissedAlerts]);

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

  const hasCajaTurnoActivo = resolvedRole === "CAJA" && !!turno && turno.estado === "ABIERTO";
  const menuChecked = hasCajaTurnoActivo && inventarioQ.isSuccess;
  const menuHasItems = (inventarioQ.data ?? []).length > 0;
  const backendConfirmedNoTurno = turnoActivoQ.isSuccess && !turnoActivoQ.data;
  const needsTurno = resolvedRole === "CAJA" && !turno && backendConfirmedNoTurno;
  const showTurnoModal = needsTurno;
  const needsMenu = hasCajaTurnoActivo && (menuSetupLocked || (menuChecked && !menuHasItems));
  const verifyingTurno = resolvedRole === "CAJA" && !turnoActivoQ.isSuccess;
  const verifyingMenu = hasCajaTurnoActivo && !menuSetupLocked && !menuChecked;
  const blockCajaNavigation = showTurnoModal || needsMenu || verifyingTurno || verifyingMenu;

  const productosDisponiblesMenu = useMemo(() => {
    const inventarioProductoIds = new Set((inventarioQ.data || []).map((i) => i.productoId));
    return (productosQ.data || []).filter(
      (p) => p.activo && p.tipoVenta === "MENU_DIARIO" && !inventarioProductoIds.has(p.id)
    );
  }, [productosQ.data, inventarioQ.data]);
  const montoInicialValido = Number(montoInicial) > 0;
  const clientesQ = useQuery({
    queryKey: ["fiados-clientes-menu", fiadosEnabled, showPagoDeuda],
    queryFn: () => posApi.getClientes(true),
    enabled: fiadosEnabled && (showFiadosMenu || showPagoDeuda)
  });
  const clienteDetalleQ = useQuery({
    queryKey: ["fiado-cliente-detalle-layout", selectedClienteId],
    queryFn: () => posApi.getClienteById(selectedClienteId as number),
    enabled: showPagoDeuda && !!selectedClienteId
  });
  const abonoM = useMutation({
    mutationFn: () =>
      posApi.registrarAbonoFiado({
        clienteId: selectedClienteId as number,
        montoEfectivo: parseCurrencyInput(abonoEfectivo),
        montoTransferencia: parseCurrencyInput(abonoTransferencia),
        observacion: abonoObservacion.trim() || undefined
      }),
    onSuccess: async () => {
      setShowPagoDeuda(false);
      setSelectedClienteId(null);
      setAbonoEfectivo("0");
      setAbonoTransferencia("0");
      setAbonoObservacion("");
      await queryClient.invalidateQueries({ queryKey: ["fiados-clientes-menu"] });
      await queryClient.invalidateQueries({ queryKey: ["fiado-cliente-detalle-layout"] });
      await queryClient.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      await queryClient.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
      if (resolvedRole === "CAJA") {
        posApi.getTurnoActivo().then((t) => setTurno(t)).catch(() => {});
      }
    }
  });
  const logoutButtonClass =
    resolvedRole === "DOMI"
      ? "inline-flex w-full items-center justify-center gap-1 rounded-xl border border-pos-danger/30 bg-pos-dangerSoft px-2 py-2 text-xs font-semibold text-pos-danger hover:opacity-80 md:hidden"
      : "btn-ghost w-full whitespace-nowrap px-2 py-2 text-xs sm:w-auto sm:px-3 sm:text-sm";
  const logoutButtonDesktopDomiClass =
    "hidden items-center justify-center gap-1 rounded-xl border border-pos-danger/30 bg-pos-dangerSoft px-3 py-2 text-sm font-semibold text-pos-danger hover:opacity-80 md:inline-flex";
  const isDomiMobileNav = resolvedRole === "DOMI";
  const totalAbono = parseCurrencyInput(abonoEfectivo) + parseCurrencyInput(abonoTransferencia);

  function pushDebtCalcValue(token: string) {
    const update = (curr: string) => {
      if (token === "C") return "0";
      if (token === "<") return curr.length <= 1 ? "0" : curr.slice(0, -1);
      if (curr === "0") return token;
      return curr + token;
    };
    if (activeDebtField === "TRANSFERENCIA") {
      setAbonoTransferencia((prev) => update(prev));
    } else {
      setAbonoEfectivo((prev) => update(prev));
    }
  }

  return (
    <div className="min-h-screen overflow-x-hidden">
      <header className="sticky top-0 z-20 overflow-x-hidden border-b border-pos-border bg-pos-card">
        <div className="grid grid-cols-1 gap-2 px-2 py-2 sm:flex sm:items-center sm:justify-between sm:px-4 sm:py-3">
          <div className="grid min-w-0 grid-cols-[minmax(0,1.2fr)_minmax(0,0.85fr)_auto_auto] items-center gap-1 overflow-hidden text-[11px] sm:flex sm:items-center sm:gap-2 sm:text-sm">
            <div className="flex min-w-0 items-center gap-2 truncate">
              <img src="/images/logo.png" alt="MentaPOS" className="h-7 w-7 flex-shrink-0" />
              <span className="min-w-0 truncate text-sm font-bold sm:shrink-0 sm:text-lg">
                <span className="text-pos-text">Menta</span>
                <span className="text-pos-forest">POS</span>
              </span>
            </div>
            <span className="min-w-0 truncate text-right font-semibold sm:max-w-[220px] sm:text-left">{username}</span>
            {resolvedRole === "DOMI" && (
              <button className={logoutButtonClass} onClick={clearAuth}>
                <LogOut size={16} className="mr-1" />
                Salir
              </button>
            )}
            {resolvedRole === "CAJA" && (
              <>
                <span className={clsx("rounded-full px-1.5 py-1 text-[10px] font-semibold whitespace-nowrap sm:px-2 sm:text-xs", turnoClass)}>
                  Turno: {turno?.estado ?? "CERRADO"}
                </span>
                <button className="btn-soft relative h-7 w-7 shrink-0 p-0 sm:hidden" onClick={() => setShowAlerts((v) => !v)}>
                  <Bell size={14} />
                  {lowStockAlerts.length > 0 && (
                    <span className="absolute -right-1 -top-1 rounded-full bg-pos-danger px-1 text-[9px] font-bold text-white">
                      {lowStockAlerts.length}
                    </span>
                  )}
                </button>
              </>
            )}
          </div>
          <div className="grid min-w-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            {fiadosEnabled && (
              <button aria-label="Abrir menú de fiados" className="btn-soft relative hidden h-9 w-9 shrink-0 p-0 sm:inline-flex sm:items-center sm:justify-center" onClick={() => setShowFiadosMenu((v) => !v)}>
                <HandCoins size={14} />
              </button>
            )}
            {resolvedRole === "CAJA" && (
              <>
                <button className="btn-soft relative hidden h-9 w-9 shrink-0 p-0 sm:inline-flex sm:items-center sm:justify-center" onClick={() => setShowAlerts((v) => !v)}>
                  <Bell size={14} />
                  {lowStockAlerts.length > 0 && (
                    <span className="absolute -right-1 -top-1 rounded-full bg-pos-danger px-1 text-[9px] font-bold text-white">
                      {lowStockAlerts.length}
                    </span>
                  )}
                </button>
                <button className="btn-soft w-full whitespace-nowrap px-2 py-2 text-xs sm:w-auto sm:px-3 sm:text-sm" onClick={() => navigate("/turnos")} disabled={needsTurno || verifyingTurno || verifyingMenu}>
                  {turno?.estado === "ABIERTO" ? "Cerrar turno" : "Abrir turno"}
                </button>
              </>
            )}
            {resolvedRole === "DOMI" && (
              <button className={logoutButtonDesktopDomiClass} onClick={clearAuth}>
                <LogOut size={16} className="mr-1" />
                Salir
              </button>
            )}
            {resolvedRole !== "DOMI" && (
              <button className={logoutButtonClass} onClick={clearAuth}>
                <LogOut size={16} className="mr-1" />
                Salir
              </button>
            )}
          </div>
        </div>

        {!blockCajaNavigation && (
          <div className="w-full max-w-[100vw] overflow-x-hidden border-t border-pos-border">
            <nav
              className={clsx(
                "grid gap-2 px-2 py-2 sm:inline-flex sm:px-4",
                isDomiMobileNav && "grid-cols-2 bg-pos-bg/80"
              )}
              style={{ gridTemplateColumns: `repeat(${Math.max(menu.length, 1)}, minmax(0, 1fr))` }}
            >
              {menu.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    clsx(
                      "inline-flex min-w-0 items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs text-center sm:shrink-0 sm:gap-2 sm:px-3 sm:text-sm",
                      isDomiMobileNav && "min-h-[44px] gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold shadow-sm",
                      isActive ? "border-pos-accent bg-pos-accentSoft text-pos-text" : "border-pos-border bg-pos-card hover:bg-pos-bg"
                    )
                  }
                >
                  {item.icon}
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
        )}
      </header>

      {showAlerts && resolvedRole === "CAJA" && (
        <div className="fixed right-4 top-20 z-40 w-[360px] max-w-[95vw] rounded-2xl border border-pos-border bg-pos-card p-4 shadow-pos">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="font-semibold">Alertas de inventario</h4>
            <div className="flex gap-1">
              {lowStockAlerts.length > 0 && (
                <button
                  className="btn-ghost px-2 py-1 text-xs"
                  onClick={() =>
                    flushSync(() =>
                      setDismissedAlerts((prev) => ({
                        ...prev,
                        ...Object.fromEntries(lowStockAlerts.map((a) => [a.id, a.stockActual]))
                      }))
                    )
                  }
                >
                  Borrar
                </button>
              )}
              <button aria-label="Cerrar alertas" className="btn-ghost p-1" onClick={() => setShowAlerts(false)}>
                <X size={14} />
              </button>
            </div>
          </div>
          {restockM.isError && <ErrorState error={restockM.error} className="mb-2" />}
          {lowStockAlerts.length === 0 && (
            <EmptyState message="No hay productos en nivel minimo o agotados." className="py-4" />
          )}
          <div className="grid gap-2">
            {lowStockAlerts.map((a) => (
              <div key={a.id} className="rounded-xl border border-pos-danger/30 bg-pos-dangerSoft p-2">
                <p className="text-sm font-semibold">{a.producto}</p>
                <p className="text-xs text-pos-danger">Se esta acabando: {a.stockActual}/{a.stockInicial}</p>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    className="input h-8"
                    value={restockQtyByAlert[a.id] ?? "5"}
                    aria-label={`Cantidad a reabastecer de ${a.producto}`}
                    inputMode="numeric"
                    onChange={(e) => setRestockQtyByAlert((prev) => ({ ...prev, [a.id]: e.target.value }))}
                  />
                  <button
                    className="btn-soft h-8 px-2 text-xs"
                    onClick={() => {
                      const cantidad = Number(restockQtyByAlert[a.id] ?? "5");
                      if (!Number.isFinite(cantidad) || cantidad <= 0) return;
                      hideAlertNow(a.id, a.stockActual + cantidad);
                      restockM.mutate({
                        id: a.id,
                        cantidad,
                        stockAntes: a.stockActual
                      });
                    }}
                    disabled={restockM.isPending || Number(restockQtyByAlert[a.id] ?? "5") <= 0}
                  >
                    {restockM.isPending && restockM.variables?.id === a.id ? "Guardando…" : "Agregar stock"}
                  </button>
                  <button
                    className="btn-ghost h-8 px-2 text-xs"
                    onClick={() => hideAlertNow(a.id, a.stockActual)}
                  >
                    Ocultar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showFiadosMenu && fiadosEnabled && (
        <div className="fixed right-4 top-20 z-40 w-[300px] max-w-[95vw] rounded-2xl border border-pos-border bg-pos-card p-4 shadow-pos">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="font-semibold">Fiados</h4>
            <button aria-label="Cerrar menú de fiados" className="btn-ghost p-1" onClick={() => setShowFiadosMenu(false)}>
              <X size={14} />
            </button>
          </div>
          <div className="grid gap-2">
            <button
              className="btn-soft w-full justify-start gap-2 px-3 py-3 text-left"
              onClick={() => {
                activarModoFiado();
                setShowFiadosMenu(false);
                navigate("/ventas");
              }}
            >
              <HandCoins size={18} />
              <div>
                <div className="font-semibold">Registrar venta fiada</div>
                <div className="text-xs text-pos-muted">Crear una venta a crédito</div>
              </div>
            </button>
            <button
              className="btn-soft w-full justify-start gap-2 px-3 py-3 text-left"
              onClick={() => {
                setShowFiadosMenu(false);
                abonoM.reset();
                setShowPagoDeuda(true);
              }}
            >
              <Wallet size={18} />
              <div>
                <div className="font-semibold">Pagar deuda</div>
                <div className="text-xs text-pos-muted">Registrar abono de cliente</div>
              </div>
            </button>
          </div>
        </div>
      )}

      {showPagoDeuda && fiadosEnabled && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-lg p-5">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-semibold">Pagar deuda</h4>
              <button aria-label="Cerrar" className="btn-ghost p-1" onClick={() => { setShowPagoDeuda(false); setSelectedClienteId(null); }}>
                <X size={14} />
              </button>
            </div>

            {!selectedClienteId ? (
              <div className="max-h-[60vh] overflow-auto">
                {clientesQ.isLoading && <LoadingState label="Cargando clientes con deuda…" />}
                {clientesQ.isError && <ErrorState error={clientesQ.error} />}
                {clientesQ.data && clientesQ.data.length === 0 && (
                  <EmptyState message="Ningún cliente tiene deuda pendiente." />
                )}
                {clientesQ.data?.map((cliente: Cliente) => (
                  <button
                    key={cliente.id}
                    className="w-full rounded-lg border border-pos-border p-3 text-left hover:bg-pos-bg"
                    onClick={() => setSelectedClienteId(cliente.id)}
                  >
                    <p className="font-semibold">{cliente.nombre}</p>
                    <p className="text-xs text-pos-muted">{cliente.telefono}</p>
                    <p className="text-sm font-bold text-pos-danger">{money.format(cliente.deudaTotal)}</p>
                  </button>
                ))}
              </div>
            ) : (
              <>
                {clienteDetalleQ.isLoading && <LoadingState label="Cargando detalle…" />}
                {clienteDetalleQ.isError && <ErrorState error={clienteDetalleQ.error} />}
                {clienteDetalleQ.data && (
                  <>
                    <div className="mb-3 rounded-lg border border-pos-border bg-pos-bg p-3">
                      <p className="font-semibold">{clienteDetalleQ.data.nombre}</p>
                      <p className="text-xs text-pos-muted">{clienteDetalleQ.data.telefono}</p>
                      <p className="mt-2 text-xl font-bold text-pos-danger">
                        Deuda: {money.format(clienteDetalleQ.data.deudaTotal)}
                      </p>
                    </div>

                    <div className="grid gap-2 md:grid-cols-2">
                      <div>
                        <button
                          className={activeDebtField === "EFECTIVO" ? "btn-soft w-full border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost w-full"}
                          onClick={() => setActiveDebtField("EFECTIVO")}
                        >
                          Efectivo
                        </button>
                        <input
                          className="input mt-1"
                          value={formatCurrencyInput(abonoEfectivo)}
                          onChange={(e) => {
                            const cleaned = e.target.value.replace(/[^\d]/g, "");
                            setAbonoEfectivo(cleaned || "0");
                          }}
                          inputMode="numeric"
                          aria-label="Abono en efectivo"
                          aria-describedby="deuda-efectivo-error"
                        />
                        <FieldError id="deuda-efectivo-error" message={getFieldError(abonoM.error, "montoEfectivo")} />
                      </div>
                      <div>
                        <button
                          className={activeDebtField === "TRANSFERENCIA" ? "btn-soft w-full border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost w-full"}
                          onClick={() => setActiveDebtField("TRANSFERENCIA")}
                        >
                          Transferencia
                        </button>
                        <input
                          className="input mt-1"
                          value={formatCurrencyInput(abonoTransferencia)}
                          onChange={(e) => {
                            const cleaned = e.target.value.replace(/[^\d]/g, "");
                            setAbonoTransferencia(cleaned || "0");
                          }}
                          inputMode="numeric"
                          aria-label="Abono por transferencia"
                          aria-describedby="deuda-transferencia-error"
                        />
                        <FieldError id="deuda-transferencia-error" message={getFieldError(abonoM.error, "montoTransferencia")} />
                      </div>
                    </div>

                    <div className="mt-2 grid grid-cols-3 gap-1">
                      {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "<"].map((k) => (
                        <button key={k} className="btn-ghost text-sm" onClick={() => pushDebtCalcValue(k)}>
                          {k}
                        </button>
                      ))}
                    </div>

                    <div className="mt-2">
                      <input
                        className="input w-full"
                        placeholder="Observación (opcional)"
                        aria-label="Observación del abono"
                        aria-describedby="deuda-observacion-error"
                        value={abonoObservacion}
                        onChange={(e) => setAbonoObservacion(e.target.value)}
                      />
                      <FieldError id="deuda-observacion-error" message={getFieldError(abonoM.error, "observacion")} />
                    </div>

                    <div className="mt-3 flex items-center justify-between rounded-lg bg-pos-bg p-2">
                      <span className="text-sm text-pos-muted">Total abono:</span>
                      <span className="font-semibold text-pos-forest">{money.format(totalAbono)}</span>
                    </div>

                    {abonoM.isError && (
                      <ErrorState
                        className="mt-3"
                        message={getErrorMessageExcept(abonoM.error, ["montoEfectivo", "montoTransferencia", "observacion"])}
                      />
                    )}

                    <div className="mt-3 flex gap-2">
                      <button className="btn-ghost flex-1" onClick={() => setSelectedClienteId(null)} disabled={abonoM.isPending}>
                        Atrás
                      </button>
                      <button
                        className="btn-primary flex-1"
                        disabled={totalAbono <= 0 || abonoM.isPending}
                        onClick={() => abonoM.mutate()}
                      >
                        {abonoM.isPending ? "Guardando…" : "Registrar abono"}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl p-4 md:p-6">
        {verifyingTurno && (
          <div className="grid min-h-[70vh] place-items-center" role="status">
            <p className="text-sm text-pos-muted">Verificando turno activo…</p>
          </div>
        )}
        {verifyingMenu && !verifyingTurno && (
          <div className="grid min-h-[70vh] place-items-center" role="status">
            <p className="text-sm text-pos-muted">Verificando menu del dia…</p>
          </div>
        )}
        {showTurnoModal && (
          <div className="grid min-h-[70vh] place-items-center">
            <div className="card w-full max-w-xl p-6 text-center">
              <p className="text-xs uppercase tracking-wide text-pos-muted">Inicio de jornada</p>
              <h2 className="mt-2 text-2xl font-bold">Debes abrir turno para continuar</h2>
              <p className="mt-3 text-sm text-pos-muted">Hasta abrir turno no se muestran las opciones de caja.</p>
              <div className="mt-4 grid gap-2">
                <input
                  className="input"
                  value={montoInicial ? Number(montoInicial).toLocaleString("es-CO") : ""}
                  onChange={(e) => setMontoInicial(e.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  placeholder="Monto inicial"
                  aria-label="Monto inicial"
                  aria-describedby="layout-monto-error"
                />
                <FieldError
                  id="layout-monto-error"
                  message={!montoInicialValido ? "El monto inicial debe ser mayor a 0." : getFieldError(openTurnoM.error, "montoInicial")}
                />
                <button
                  className="btn-primary py-3 text-base"
                  onClick={() => openTurnoM.mutate()}
                  disabled={openTurnoM.isPending || !montoInicialValido}
                >
                  {openTurnoM.isPending ? "Abriendo…" : "Abrir turno"}
                </button>
                {openTurnoM.isError && <ErrorState message={getErrorMessageExcept(openTurnoM.error, ["montoInicial"])} />}
              </div>
            </div>
          </div>
        )}

        {needsMenu && !showTurnoModal && (
          <div className="grid min-h-[70vh] place-items-center">
            <div className="card w-full max-w-3xl p-6">
              <p className="text-xs uppercase tracking-wide text-pos-muted">Inicio de jornada</p>
              <h2 className="mt-2 text-2xl font-bold">Configura el menu del dia</h2>
              <p className="mt-2 text-sm text-pos-muted">
                Agrega los platos de menu diario con su cantidad inicial. Luego se habilitan las opciones de caja.
              </p>

              <div className="mt-4 grid gap-2 md:grid-cols-[1fr_160px_140px] md:items-start">
                <div>
                <select
                  className="input"
                  aria-label="Producto del menú"
                  aria-describedby="layout-producto-error"
                  disabled={productosQ.isLoading}
                  value={productoId}
                  onChange={(e) => setProductoId(e.target.value ? Number(e.target.value) : "")}
                >
                  <option value="">Selecciona producto...</option>
                  {productosDisponiblesMenu.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} - {money.format(Number(p.precio))}
                    </option>
                  ))}
                </select>
                <FieldError id="layout-producto-error" message={getFieldError(addMenuItemM.error, "productoId")} />
                </div>
                <div>
                <input
                  className="input"
                  inputMode="numeric"
                  aria-label="Cantidad inicial"
                  aria-describedby="layout-stock-error"
                  value={stockInicial}
                  onChange={(e) => setStockInicial(e.target.value)}
                  placeholder="Cantidad"
                />
                <FieldError id="layout-stock-error" message={getFieldError(addMenuItemM.error, "stockInicial")} />
                </div>
                <button
                  className="btn-primary"
                  onClick={() => addMenuItemM.mutate()}
                  disabled={!productoId || Number(stockInicial) <= 0 || addMenuItemM.isPending}
                >
                  {addMenuItemM.isPending ? "Guardando…" : "Agregar"}
                </button>
              </div>

              {productosQ.isLoading && <LoadingState label="Cargando productos…" rows={2} className="mt-2" />}
              {!productosQ.isLoading && productosDisponiblesMenu.length === 0 && (
                <p className="mt-2 text-sm text-pos-muted">
                  No hay mas productos activos para agregar al menu de hoy.
                </p>
              )}

              <div className="mt-4 grid gap-2 md:grid-cols-2">
                {(inventarioQ.data || []).map((i) => (
                  <div key={i.id} className="rounded-xl border border-pos-border bg-pos-card p-3">
                    <p className="font-semibold">{i.producto}</p>
                    <p className="text-sm text-pos-muted">Inicial: {i.stockInicial}</p>
                    <p className="text-sm text-pos-muted">Disponible: {i.stockActual}</p>
                  </div>
                ))}
              </div>

              {(addMenuItemM.isError || inventarioQ.isError || productosQ.isError) && (
                <ErrorState
                  className="mt-3"
                  message={getErrorMessageExcept(addMenuItemM.error || inventarioQ.error || productosQ.error, ["productoId", "stockInicial"])}
                />
              )}

              <div className="mt-4 flex justify-end">
                <button
                  className="btn-primary"
                  disabled={(inventarioQ.data?.length || 0) === 0}
                  onClick={() => {
                    setMenuSetupLocked(false);
                    queryClient.invalidateQueries({ queryKey: ["catalogo-hoy"] });
                    queryClient.invalidateQueries({ queryKey: ["inventario-ventas"] });
                    queryClient.refetchQueries({ queryKey: ["catalogo-hoy"], type: "active" });
                    queryClient.refetchQueries({ queryKey: ["inventario-ventas"], type: "active" });
                    navigate("/ventas");
                  }}
                >
                  Finalizar menu del dia
                </button>
              </div>
            </div>
          </div>
        )}

        {!blockCajaNavigation && <Outlet />}
      </main>
    </div>
  );
}
