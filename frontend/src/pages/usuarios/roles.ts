/** Roles que puede asignar el ADMIN y qué hace cada uno. */
export const ROLES = [
  { id: "CAJA", nombre: "Caja", detalle: "Vende, abre y cierra turnos, y registra gastos y fiados." },
  { id: "MESERO", nombre: "Mesero", detalle: "Toma pedidos en el salón desde el celular." },
  { id: "DOMI", nombre: "Domiciliario", detalle: "Gestiona los domicilios del turno." }
] as const;

export function nombreRol(rol: string): string {
  return ROLES.find((r) => r.id === rol)?.nombre ?? rol;
}
