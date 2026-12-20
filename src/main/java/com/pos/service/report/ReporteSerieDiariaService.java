package com.pos.service.report;

import com.pos.dto.report.SerieDiariaDTO;
import com.pos.exception.BadRequestException;
import com.pos.repository.MovimientoFinancieroRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Serie diaria (ventas netas y gastos) para la gráfica del dashboard. */
@Service
@RequiredArgsConstructor
public class ReporteSerieDiariaService {

    private static final int MAX_DIAS = 366;

    private final MovimientoFinancieroRepository movimientoRepository;

    @Transactional(readOnly = true)
    public List<SerieDiariaDTO> generar(LocalDate fechaInicio, LocalDate fechaFin) {
        if (fechaInicio == null || fechaFin == null) {
            throw new BadRequestException("Las fechas son obligatorias");
        }
        if (fechaInicio.isAfter(fechaFin)) {
            throw new BadRequestException("La fecha inicio no puede ser mayor a la fecha fin");
        }
        if (ChronoUnit.DAYS.between(fechaInicio, fechaFin) >= MAX_DIAS) {
            throw new BadRequestException("El rango máximo es de un año");
        }

        Map<LocalDate, Object[]> porDia = new HashMap<>();
        for (Object[] fila : movimientoRepository.serieDiariaVentasGastos(
                fechaInicio.atStartOfDay(), fechaFin.atTime(23, 59, 59))) {
            porDia.put(aFecha(fila[0]), fila);
        }

        // Un punto por día del rango, con 0 en los días sin movimiento
        List<SerieDiariaDTO> serie = new ArrayList<>();
        for (LocalDate d = fechaInicio; !d.isAfter(fechaFin); d = d.plusDays(1)) {
            Object[] fila = porDia.get(d);
            serie.add(new SerieDiariaDTO(
                    d,
                    fila != null ? aDecimal(fila[1]) : BigDecimal.ZERO,
                    fila != null ? aDecimal(fila[2]) : BigDecimal.ZERO));
        }
        return serie;
    }

    private static LocalDate aFecha(Object valor) {
        if (valor instanceof LocalDate fecha) return fecha;
        if (valor instanceof Date fecha) return fecha.toLocalDate();
        return LocalDate.parse(String.valueOf(valor).substring(0, 10));
    }

    private static BigDecimal aDecimal(Object valor) {
        if (valor == null) return BigDecimal.ZERO;
        if (valor instanceof BigDecimal decimal) return decimal;
        return new BigDecimal(valor.toString());
    }
}
