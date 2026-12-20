package com.pos.dto.report;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Un día de la gráfica del dashboard: ventas netas (despachadas) y gastos (caja + admin). */
public record SerieDiariaDTO(LocalDate fecha, BigDecimal ventasNetas, BigDecimal gastos) {
}
