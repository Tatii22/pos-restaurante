import { useEffect, useRef, useState } from "react";
import { DayPicker, type DateRange } from "react-day-picker";
import { format } from "date-fns";
import { es } from "react-day-picker/locale";
import { parseLocalDate, formatLocalDate } from "./dateUtils";

interface DateRangePickerProps {
  fi: string;
  ff: string;
  onRangeChange: (fi: string, ff: string) => void;
}

const ChevronIcon = () => (
  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
  </svg>
);

/** Los rangos que más se consultan. La semana empieza el lunes. */
function atajos(): { etiqueta: string; desde: Date; hasta: Date }[] {
  const hoy = new Date();
  const [anio, mes, dia] = [hoy.getFullYear(), hoy.getMonth(), hoy.getDate()];
  const ayer = new Date(anio, mes, dia - 1);
  return [
    { etiqueta: "Hoy", desde: hoy, hasta: hoy },
    { etiqueta: "Ayer", desde: ayer, hasta: ayer },
    { etiqueta: "Esta semana", desde: new Date(anio, mes, dia - ((hoy.getDay() + 6) % 7)), hasta: hoy },
    { etiqueta: "Este mes", desde: new Date(anio, mes, 1), hasta: hoy },
    { etiqueta: "Mes pasado", desde: new Date(anio, mes - 1, 1), hasta: new Date(anio, mes, 0) }
  ];
}

export function DateRangePicker({ fi, ff, onRangeChange }: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [inicio, setInicio] = useState<Date | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const from = fi ? parseLocalDate(fi) : undefined;
  const to = ff ? parseLocalDate(ff) : undefined;
  const range: DateRange | undefined = inicio ? { from: inicio, to: undefined } : from ? { from, to } : undefined;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setInicio(null);
        setIsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setInicio(null);
      setIsOpen(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // Primer toque: día inicial. Segundo: día final (en cualquier orden).
  function elegirDia(dia: Date) {
    if (!inicio) return setInicio(dia);
    aplicar(...((dia < inicio ? [dia, inicio] : [inicio, dia]) as [Date, Date]));
  }

  function aplicar(a: Date, b: Date) {
    onRangeChange(formatLocalDate(a), formatLocalDate(b));
    cerrar();
  }

  function cerrar() {
    setInicio(null);
    setIsOpen(false);
  }

  const displayText = from && to
    ? fi === ff
      ? format(from, "d MMM yyyy", { locale: es })
      : `${format(from, "d MMM yyyy", { locale: es })} → ${format(to, "d MMM yyyy", { locale: es })}`
    : "Seleccionar rango de fechas";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={`Cambiar fechas: ${displayText}`}
        onClick={() => (isOpen ? cerrar() : setIsOpen(true))}
        className="pulsable flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-pos-border bg-pos-card px-3.5 text-left text-sm hover:border-pos-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest"
      >
        <svg className="h-4 w-4 shrink-0 text-pos-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
        </svg>
        <span className="min-w-0 flex-1 truncate tabular-nums text-pos-text">{displayText}</span>
        <svg
          className={`h-3.5 w-3.5 shrink-0 text-pos-muted transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full z-[100] mt-2 w-[19.75rem] max-w-[calc(100vw-2rem)] animate-entrar rounded-2xl sm:left-auto sm:right-0 border border-pos-border bg-pos-card p-3 shadow-xl shadow-pos-text/10">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {atajos().map((o) => (
              <button
                key={o.etiqueta}
                type="button"
                className="pulsable min-h-11 rounded-full border border-pos-border px-3 text-sm font-medium hover:bg-pos-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest"
                onClick={() => aplicar(o.desde, o.hasta)}
              >
                {o.etiqueta}
              </button>
            ))}
          </div>
          <p className="border-t border-pos-border pt-2 text-center text-sm text-pos-text/80" role="status">
            {inicio ? "Ahora toca el último día" : "Toca el primer día"}
          </p>
          <DayPicker
            mode="range"
            selected={range}
            onSelect={(_, dia) => elegirDia(dia)}
            locale={es}
            defaultMonth={to}
            classNames={{
              root: "m-0 p-0",
              months: "relative flex flex-col",
              month: "m-0",
              month_caption: "flex h-11 items-center justify-center",
              caption_label: "text-sm font-semibold text-pos-text",
              nav: "absolute inset-x-0 top-0 flex items-center justify-between",
              button_previous: "flex h-11 w-11 items-center justify-center rounded-lg text-pos-text transition-colors hover:bg-pos-bg",
              button_next: "flex h-11 w-11 items-center justify-center rounded-lg text-pos-text transition-colors hover:bg-pos-bg",
              month_grid: "w-full border-collapse",
              weekdays: "flex",
              weekday: "w-10 flex-1 py-1 text-center text-xs font-medium text-pos-text/80",
              week: "flex",
              day: "h-11 w-10 flex-1 p-0 text-sm",
              day_button: "flex h-full w-full items-center justify-center rounded-lg text-sm font-normal text-inherit transition-colors hover:bg-pos-accentMedium hover:text-pos-text",
              selected: "bg-pos-forest text-white",
              range_start: "rounded-l-lg",
              range_end: "rounded-r-lg",
              range_middle: "!bg-pos-accentSoft !text-pos-text",
              today: "font-bold",
              outside: "text-pos-muted/60",
              disabled: "text-pos-muted/60",
              hidden: "invisible",
            }}
            components={{
              Chevron: ({ orientation }) =>
                orientation === "left" ? <ChevronIcon /> : <ChevronRightIcon />,
            }}
          />
        </div>
      )}
    </div>
  );
}
