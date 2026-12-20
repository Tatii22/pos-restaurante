import { Bell, HandCoins, LogOut } from "lucide-react";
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
  turnosDisabled,
  blockNavigation,
  clearAuth,
}: Props) {
  const navigate = useNavigate();
  const turnoClass =
    turno?.estado === "ABIERTO"
      ? "bg-pos-accentSoft text-pos-forest"
      : "bg-pos-dangerSoft text-pos-danger";
  // DOMI y MESERO trabajan desde el celular: navegación grande y "Salir" a la vista
  const esRolMovil = resolvedRole === "DOMI" || resolvedRole === "MESERO";
  const logoutButtonClass =
    esRolMovil
      ? "inline-flex w-full items-center justify-center gap-1 rounded-xl border border-pos-danger/30 bg-pos-dangerSoft px-2 py-2 text-xs font-semibold text-pos-danger hover:opacity-80 md:hidden"
      : "btn-ghost w-full whitespace-nowrap px-2 py-2 text-xs sm:w-auto sm:px-3 sm:text-sm";
  const logoutButtonDesktopDomiClass =
    "hidden items-center justify-center gap-1 rounded-xl border border-pos-danger/30 bg-pos-dangerSoft px-3 py-2 text-sm font-semibold text-pos-danger hover:opacity-80 md:inline-flex";
  const isDomiMobileNav = esRolMovil;

  return (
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
          {esRolMovil && (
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
              <button className="btn-soft relative h-7 w-7 shrink-0 p-0 sm:hidden" onClick={onToggleAlerts}>
                <Bell size={14} />
                {alertasCount > 0 && (
                  <span className="absolute -right-1 -top-1 rounded-full bg-pos-danger px-1 text-[9px] font-bold text-white">
                    {alertasCount}
                  </span>
                )}
              </button>
            </>
          )}
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {fiadosEnabled && (
            <button aria-label="Abrir menú de fiados" className="btn-soft relative hidden h-9 w-9 shrink-0 p-0 sm:inline-flex sm:items-center sm:justify-center" onClick={onToggleFiados}>
              <HandCoins size={14} />
            </button>
          )}
          {resolvedRole === "CAJA" && (
            <>
              <button className="btn-soft relative hidden h-9 w-9 shrink-0 p-0 sm:inline-flex sm:items-center sm:justify-center" onClick={onToggleAlerts}>
                <Bell size={14} />
                {alertasCount > 0 && (
                  <span className="absolute -right-1 -top-1 rounded-full bg-pos-danger px-1 text-[9px] font-bold text-white">
                    {alertasCount}
                  </span>
                )}
              </button>
              <button className="btn-soft w-full whitespace-nowrap px-2 py-2 text-xs sm:w-auto sm:px-3 sm:text-sm" onClick={() => navigate("/turnos")} disabled={turnosDisabled}>
                {turno?.estado === "ABIERTO" ? "Cerrar turno" : "Abrir turno"}
              </button>
            </>
          )}
          {esRolMovil && (
            <button className={logoutButtonDesktopDomiClass} onClick={clearAuth}>
              <LogOut size={16} className="mr-1" />
              Salir
            </button>
          )}
          {!esRolMovil && (
            <button className={logoutButtonClass} onClick={clearAuth}>
              <LogOut size={16} className="mr-1" />
              Salir
            </button>
          )}
        </div>
      </div>

      {!blockNavigation && (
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
