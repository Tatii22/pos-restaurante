import { Bell, HandCoins, LogOut } from "lucide-react";
import { useEffect, useRef } from "react";
import clsx from "clsx";
import { NavLink, useNavigate } from "react-router-dom";
import type { Role, Turno } from "../../shared/types";
import type { MenuItem } from "./navItems";

type Props = {
  username: string | null;
  resolvedRole: Role | null;
  turno: Turno | null;
  menu: MenuItem[];
  fiadosEnabled: boolean;
  alertasCount: number;
  /** Contador junto a una opción del menú (ruta → cantidad), p. ej. ventas de meseros por confirmar. */
  menuBadges?: Record<string, number>;
  onToggleAlerts: () => void;
  onToggleFiados: () => void;
  alertasAbiertas?: boolean;
  fiadosAbierto?: boolean;
  /** Deshabilita "Abrir/Cerrar turno" mientras se verifica o configura la jornada. */
  turnosDisabled: boolean;
  /** Oculta la navegación hasta que la caja tenga turno y menú del día. */
  blockNavigation: boolean;
  clearAuth: () => void;
};

export function AppHeader({
  username,
  resolvedRole,
  turno,
  menu,
  fiadosEnabled,
  alertasCount,
  menuBadges = {},
  onToggleAlerts,
  onToggleFiados,
  alertasAbiertas = false,
  fiadosAbierto = false,
  turnosDisabled,
  blockNavigation,
  clearAuth,
}: Props) {
  const navigate = useNavigate();
  const headerRef = useAltoHeader();
  const turnoAbierto = turno?.estado === "ABIERTO";
  const turnoClass = turnoAbierto ? "badge-success" : "badge-danger";
  // DOMI y MESERO tienen pocas opciones: botones grandes que llenan el ancho
  const esRolMovil = resolvedRole === "DOMI" || resolvedRole === "MESERO";
  const esCaja = resolvedRole === "CAJA";
  const iconButton = "btn-soft relative inline-flex h-10 w-10 shrink-0 items-center justify-center p-0";

  return (
    <header ref={headerRef} className="sticky top-0 z-20 border-b border-pos-border bg-pos-card">
      <div className="flex items-center gap-2 px-3 py-2 sm:px-4 sm:py-3">
        <div className="flex shrink-0 items-center gap-2">
          <img src="/images/logo.png" alt="MentaPOS" className="h-7 w-7" />
          <span className="hidden text-lg font-bold sm:inline">
            <span className="text-pos-text">Menta</span>
            <span className="text-pos-forest">POS</span>
          </span>
        </div>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold sm:flex-none sm:max-w-[220px]">{username}</span>
        {esCaja && (
          <span className={clsx("hidden whitespace-nowrap sm:inline-flex", turnoClass)}>
            Turno {turnoAbierto ? "abierto" : "cerrado"}
          </span>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {fiadosEnabled && (
            <button
              type="button"
              aria-label="Fiados: registrar venta fiada o pagar deuda"
              aria-expanded={fiadosAbierto}
              title="Fiados"
              className={iconButton}
              data-panel-toggle
              onClick={onToggleFiados}
            >
              <HandCoins size={18} />
            </button>
          )}
          {esCaja && (
            <button
              type="button"
              aria-label={`Alertas de inventario, ${alertasCount}`}
              aria-expanded={alertasAbiertas}
              title="Alertas de inventario"
              className={iconButton}
              data-panel-toggle
              onClick={onToggleAlerts}
            >
              <Bell size={18} />
              {alertasCount > 0 && (
                <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-pos-danger px-1 text-center text-[10px] font-bold leading-5 text-white">
                  {alertasCount}
                </span>
              )}
            </button>
          )}
          {esCaja && (
            <button
              className="btn-soft hidden whitespace-nowrap sm:inline-flex"
              onClick={() => navigate("/turnos")}
              disabled={turnosDisabled}
            >
              {turnoAbierto ? "Cerrar turno" : "Abrir turno"}
            </button>
          )}
          <button type="button" className="btn-ghost inline-flex min-h-10 items-center gap-1 whitespace-nowrap px-3" onClick={clearAuth}>
            <LogOut size={18} />
            Salir
          </button>
        </div>
      </div>

      {esCaja && (
        <div className="flex items-center justify-between gap-2 border-t border-pos-border px-3 py-2 sm:hidden">
          <span className={clsx("whitespace-nowrap", turnoClass)}>Turno {turnoAbierto ? "abierto" : "cerrado"}</span>
          <button className="btn-soft min-h-10 whitespace-nowrap px-3 text-sm" onClick={() => navigate("/turnos")} disabled={turnosDisabled}>
            {turnoAbierto ? "Cerrar turno" : "Abrir turno"}
          </button>
        </div>
      )}

      {!blockNavigation && (
        <div className="border-t border-pos-border">
          <nav
            aria-label="Navegación principal"
            className={clsx(
              "px-2 py-2 sm:px-4",
              esRolMovil
                ? "grid gap-2 bg-pos-bg/80 sm:flex"
                : "flex gap-2 overflow-x-auto whitespace-nowrap [scrollbar-width:thin]"
            )}
            style={esRolMovil ? { gridTemplateColumns: `repeat(${Math.max(menu.length, 1)}, minmax(0, 1fr))` } : undefined}
          >
            {menu.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  clsx(
                    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3 py-2 text-sm",
                    esRolMovil && "min-h-11 min-w-0 font-semibold shadow-sm",
                    isActive ? "border-pos-accent bg-pos-accentSoft text-pos-text" : "border-pos-border bg-pos-card hover:bg-pos-bg"
                  )
                }
              >
                {item.icon}
                {item.label}
                {(menuBadges[item.to] ?? 0) > 0 && (
                  <span
                    className="rounded-full bg-pos-warning px-1.5 text-[10px] font-bold leading-4 text-white"
                    aria-label={`${menuBadges[item.to]} pendientes`}
                  >
                    {menuBadges[item.to]}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}

/** Publica el alto real del header en --header-h (Ventas lo usa para ocupar el alto restante). */
function useAltoHeader() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const publicar = () => document.documentElement.style.setProperty("--header-h", `${el.offsetHeight}px`);
    publicar();
    const ro = new ResizeObserver(publicar);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return ref;
}
