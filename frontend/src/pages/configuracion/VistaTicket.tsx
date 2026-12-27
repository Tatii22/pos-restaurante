import type { AdminConfig } from "../../shared/types";

/** Cómo sale la factura con estos datos (mismo orden que ImpresoraTtermicaService). */
export function VistaTicket({ config: c }: { config: AdminConfig }) {
  const datos: [string, string][] = [
    ["NIT", c.negocioNit],
    ["Tel", c.negocioTelefono],
    ["Dir", c.negocioDireccion]
  ];
  return (
    <div className="mx-auto w-full max-w-[17rem] space-y-1 break-words border border-dashed border-pos-text/40 bg-white p-4 font-mono text-xs leading-relaxed">
      <p className="text-center font-bold">{c.negocioNombre.trim() || "MentaPOS"}</p>
      {datos.map(([etiqueta, valor]) => valor.trim() && <p key={etiqueta}>{etiqueta}: {valor}</p>)}
      {c.ticketEncabezado.trim() && <p className="text-center">{c.ticketEncabezado}</p>}
      <p className="border-y border-pos-text py-1 text-center">FACTURA</p>
      <Linea nombre="1 x Almuerzo" valor="$15.000" />
      <Linea nombre="1 x Limonada" valor="$5.000" />
      <p className="flex justify-between border-y border-pos-text py-1 font-bold">
        <span>TOTAL</span>
        <span>$20.000</span>
      </p>
      <p className="text-center">{c.ticketPie.trim() || "Gracias por su compra"}</p>
    </div>
  );
}

function Linea({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <p className="flex justify-between gap-2">
      <span>{nombre}</span>
      <span>{valor}</span>
    </p>
  );
}
