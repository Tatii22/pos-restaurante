import { Bell, HandCoins, LogOut } from "lucide-react";
import { useEffect, useRef } from "react";
import clsx from "clsx";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import type { Role, Turno } from "../../shared/types";
import type { MenuItem } from "./navItems";

const MAX_OPCIONES_UNA_FILA = 5;

const NOMBRE_ROL: Record<Role, string> = { ADMIN: "Administrador", CAJA: "Caja", DOMI: "Domiciliario", MESERO: "Mesero" };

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
  const navRef = useOpcionActivaVisible();
  const turnoAbierto = turno?.estado === "ABIERTO";
  // DOMI y MESERO tienen pocas opciones: en el celular se reparten todo el ancho
  const esRolMovil = resolvedRole === "DOMI" || resolvedRole === "MESERO";
  const esCaja = resolvedRole === "CAJA";
  // Con pocas opciones todo cabe en una fila; el ADMIN tiene demasiadas y conserva dos
  const unaFila = menu.length <= MAX_OPCIONES_UNA_FILA;
  const botonIcono = "btn relative h-11 min-w-11 shrink-0 px-0 text-pos-text hover:bg-pos-bg aria-expanded:bg-pos-accentSoft";


  return (
    <header ref={headerRef} className="sticky top-0 z-20 border-b border-pos-border bg-pos-card">
      {/* Mismo ancho y márgenes que <main>, para que el encabezado se alinee con la página */}
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-3 px-4 md:px-6">
        <div className={clsx("flex h-14 shrink-0 items-center gap-2 sm:h-16", esCaja && "max-[359px]:hidden")}>
          <img src="/images/logo.png" alt="MentaPOS" className="h-8 w-8" />
          <span className="hidden text-lg font-bold sm:inline" aria-hidden="true">
            <span className="text-pos-text">Menta</span>
            <span className="text-pos-forest">POS</span>
          </span>
        </div>

        {!blockNavigation && (
          <nav
            ref={navRef}
            aria-label="Navegación principal"
            className={clsx(
              "order-last -mx-4 min-w-0 basis-[calc(100%+2rem)] overflow-x-auto border-t border-pos-border px-2 [scrollbar-width:none] md:-mx-6 md:basis-[calc(100%+3rem)] md:px-4",
              unaFila && "xl:order-none xl:mx-0 xl:flex-1 xl:basis-0 xl:border-t-0 xl:px-2"
            )}
          >
            <div className={clsx("flex", esRolMovil ? "w-full" : "w-max")}>
              {menu.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    clsx(
                      "group relative inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pos-forest",
                      unaFila && "xl:min-h-16",
                      esRolMovil && "flex-1 sm:flex-none",
                      isActive ? "text-pos-forest" : "text-pos-text/80 hover:bg-pos-bg hover:text-pos-text"
                    )
                  }
                >
                  {item.icon}
                  {item.label}
                  {(menuBadges[item.to] ?? 0) > 0 && (
                    <span
                      className="min-w-5 rounded-full border border-pos-warning bg-pos-warningSoft px-1 text-center text-xs font-bold leading-4 tabular-nums text-pos-text"
                      aria-label={`${menuBadges[item.to]} pendientes`}
                    >
                      {menuBadges[item.to]}
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 bottom-0 h-[3px] scale-x-0 rounded-t-full bg-pos-forest transition-transform duration-200 group-aria-[current=page]:scale-x-100"
                  />
                </NavLink>
              ))}
            </div>
          </nav>
        )}

        <div className="ml-auto flex min-w-0 items-center gap-1">
          {fiadosEnabled && (
            <button
              type="button"
              aria-label="Fiados: registrar venta fiada o pagar deuda"
              aria-expanded={fiadosAbierto}
              title="Fiados"
              className={clsx(botonIcono, "lg:px-3")}
              data-panel-toggle
              onClick={onToggleFiados}
            >
              <HandCoins size={18} />
              <span className="hidden lg:inline">Fiados</span>
            </button>
          )}
          {esCaja && (
            <button
              type="button"
              aria-label={`Alertas de inventario, ${alertasCount}`}
              aria-expanded={alertasAbiertas}
              title="Alertas de inventario"
              className={botonIcono}
              data-panel-toggle
              onClick={onToggleAlerts}
            >
              <Bell size={18} />
              {alertasCount > 0 && (
                <span
                  key={alertasCount}
                  className="absolute right-0 top-0 min-w-5 animate-resaltar rounded-full bg-pos-danger px-1 text-center text-xs font-bold leading-5 tabular-nums text-white"
                >
                  {alertasCount}
                </span>
              )}
            </button>
          )}
          <div className="min-w-0 max-w-[160px] px-1 leading-tight sm:px-3">
            <p className="truncate text-sm font-semibold text-pos-text" title={username ?? undefined}>
              {username}
            </p>
            {esCaja ? (
              // En el celular no cabe: el botón "Cerrar turno" ya indica que está abierto
              <p className="hidden items-center gap-1.5 whitespace-nowrap text-xs text-pos-text/80 sm:flex">
                <span aria-hidden="true" className={clsx("h-2 w-2 shrink-0 rounded-full", turnoAbierto ? "bg-pos-accent" : "bg-pos-danger")} />
                Turno {turnoAbierto ? "abierto" : "cerrado"}
              </p>
            ) : (
              resolvedRole && <p className="truncate text-xs text-pos-text/80">{NOMBRE_ROL[resolvedRole]}</p>
            )}
          </div>

          {esCaja && (
            <button
              type="button"
              className="btn-soft min-h-11 shrink-0 whitespace-nowrap px-3 sm:min-h-9 sm:py-1"
              onClick={() => navigate("/turnos")}
              disabled={turnosDisabled}
            >
              {turnoAbierto ? "Cerrar turno" : "Abrir turno"}
            </button>
          )}
          <button
            type="button"
            aria-label="Salir"
            title="Salir"
            className="btn ml-1 min-h-11 min-w-11 shrink-0 border border-pos-danger/50 px-0 text-pos-danger hover:bg-pos-dangerSoft sm:min-h-9 sm:px-3 sm:py-1"
            onClick={clearAuth}
          >
            <LogOut size={18} className={clsx(!esCaja && "ml-3 sm:ml-0")} />
            <span className={esCaja ? "hidden sm:inline" : "pr-3 sm:pr-0"}>Salir</span>
          </button>
        </div>
      </div>
    </header>
  );
}

/** Si el menú se desplaza de lado, deja a la vista la opción de la página actual. */
function useOpcionActivaVisible() {
  const ref = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    const nav = ref.current;
    const activa = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !activa) return;
    const n = nav.getBoundingClientRect();
    const a = activa.getBoundingClientRect();
    nav.scrollLeft += a.left + a.width / 2 - (n.left + n.width / 2);
  }, [pathname]);
  return ref;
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
