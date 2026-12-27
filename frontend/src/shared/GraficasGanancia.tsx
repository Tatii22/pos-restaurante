import { Bar, Doughnut } from "react-chartjs-2";
import { ArcElement, BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip } from "chart.js";
import { EmptyState } from "./EstadosVista";
import { COLOR_GRAFICA, opcionesBarrasMoneda } from "./graficas";
import { dineroConSigno, money } from "./utils";

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip);

type Props = { entro: number; gastado: number; efectivo: number; transferencia: number };

/** Dos gráficas: lo que entró frente a lo que se gastó, y cómo pagaron. Las cifras van escritas en cada una. */
export function GraficasGanancia({ entro, gastado, efectivo, transferencia }: Props) {
  const ganancia = entro - gastado;
  const opciones = opcionesBarrasMoneda();
  const medios = [
    { nombre: "Efectivo", monto: efectivo, color: COLOR_GRAFICA.accent },
    { nombre: "Transferencia", monto: transferencia, color: COLOR_GRAFICA.info }
  ];
  // Con anulaciones de otros días un medio puede quedar negativo: no se puede repartir en una dona
  const suma = medios.reduce((t, m) => t + Math.max(0, m.monto), 0);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <section className="card p-4 md:p-6">
        <h3 className="font-semibold text-pos-forest">Entró, se gastó y quedó</h3>
        {entro === 0 && gastado === 0 ? (
          <EmptyState message="Todavía no hay ventas ni gastos." />
        ) : (
          <div className="mt-3 h-64">
            <Bar
              role="img"
              aria-label={`Entró ${dineroConSigno(entro)}, se gastó ${dineroConSigno(gastado)}, ${ganancia < 0 ? "pérdida" : "ganancia"} ${dineroConSigno(ganancia)}`}
              data={{
                labels: [
                  ["Entró", dineroConSigno(entro)],
                  ["Se gastó", dineroConSigno(gastado)],
                  [ganancia < 0 ? "Pérdida" : "Ganancia", dineroConSigno(ganancia)]
                ],
                datasets: [
                  {
                    data: [entro, gastado, ganancia],
                    backgroundColor: [COLOR_GRAFICA.accent, COLOR_GRAFICA.danger, ganancia < 0 ? COLOR_GRAFICA.dangerDark : COLOR_GRAFICA.forest],
                    borderRadius: 4,
                    maxBarThickness: 56
                  }
                ]
              }}
              options={{
                ...opciones,
                // Las cifras van bajo cada barra: el eje las repetiría y en el celular les quita espacio
                scales: {
                  y: { beginAtZero: true, border: { display: false }, ticks: { display: false } },
                  x: { grid: { display: false }, ticks: { color: COLOR_GRAFICA.texto, maxRotation: 0, autoSkip: false } }
                },
                plugins: {
                  legend: { display: false },
                  tooltip: { callbacks: { title: (i) => i[0]?.label.split(",")[0] ?? "", label: (c) => dineroConSigno(Number(c.parsed.y ?? 0)) } }
                }
              }}
            />
          </div>
        )}
      </section>

      <section className="card p-4 md:p-6">
        <h3 className="font-semibold text-pos-forest">Cómo pagaron</h3>
        {suma === 0 ? (
          <EmptyState message="Todavía no ha entrado dinero." />
        ) : (
          <div className="mt-3 flex min-h-64 flex-col items-center justify-center gap-5 lg:flex-row lg:gap-8">
            <div className="h-44 w-44 shrink-0">
              <Doughnut
                role="img"
                aria-label={medios.map((m) => `${m.nombre} ${dineroConSigno(m.monto)}`).join(", ")}
                data={{
                  labels: medios.map((m) => m.nombre),
                  datasets: [{ data: medios.map((m) => Math.max(0, m.monto)), backgroundColor: medios.map((m) => m.color), borderColor: "#FFFFFF", borderWidth: medios.every((m) => m.monto > 0) ? 2 : 0 }]
                }}
                options={{
                  maintainAspectRatio: false,
                  cutout: "62%",
                  plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => money.format(Number(c.parsed)) } } }
                }}
              />
            </div>
            <dl className="w-full max-w-64 space-y-3 text-sm">
              {medios.map((m) => (
                <div key={m.nombre} className="flex items-center gap-2">
                  <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: m.color }} />
                  <dt className="flex-1">
                    {m.nombre} <span className="whitespace-nowrap tabular-nums text-pos-text/80">{Math.round((Math.max(0, m.monto) / suma) * 100)} %</span>
                  </dt>
                  <dd className="whitespace-nowrap font-semibold tabular-nums">{dineroConSigno(m.monto)}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </section>
    </div>
  );
}
