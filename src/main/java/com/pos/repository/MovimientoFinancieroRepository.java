package com.pos.repository;

import com.pos.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface MovimientoFinancieroRepository extends JpaRepository<MovimientoFinanciero, Long> {

    List<MovimientoFinanciero> findByTurnoOrderByFechaAsc(TurnoCaja turno);

    List<MovimientoFinanciero> findByFechaBetweenOrderByFechaAsc(LocalDateTime inicio, LocalDateTime fin);

    boolean existsByVentaAndTipo(Venta venta, MovimientoFinancieroTipo tipo);

    @Query("""
            select coalesce(sum(m.monto * m.direccion), 0)
            from MovimientoFinanciero m
            where m.turno = :turno
              and m.medio = :medio
            """)
    BigDecimal sumarNetoPorTurnoYMedio(@Param("turno") TurnoCaja turno, @Param("medio") MedioFinanciero medio);

    @Query("""
            select coalesce(sum(m.monto * m.direccion), 0)
            from MovimientoFinanciero m
            where m.turno = :turno
              and m.medio = :medio
              and m.tipo in :tipos
            """)
    BigDecimal sumarNetoPorTurnoMedioTipos(
            @Param("turno") TurnoCaja turno,
            @Param("medio") MedioFinanciero medio,
            @Param("tipos") Collection<MovimientoFinancieroTipo> tipos
    );

    @Query("""
            select coalesce(sum(m.monto * m.direccion), 0)
            from MovimientoFinanciero m
            where m.fecha between :inicio and :fin
              and m.medio = :medio
              and m.tipo in :tipos
            """)
    BigDecimal sumarNetoPorPeriodoMedioTipos(
            @Param("inicio") LocalDateTime inicio,
            @Param("fin") LocalDateTime fin,
            @Param("medio") MedioFinanciero medio,
            @Param("tipos") Collection<MovimientoFinancieroTipo> tipos
    );

    /**
     * Serie diaria del dashboard en una sola consulta: por día, total de ventas
     * DESPACHADA (mismo criterio que el reporte de ventas) y gastos netos de caja
     * y admin según sus movimientos (mismo criterio que rentabilidad).
     * Filas: [fecha (DATE), ventasNetas, gastos].
     */
    @Query(nativeQuery = true, value = """
            select t.dia, sum(t.ventas), sum(t.gastos)
            from (
                select cast(v.fecha as date) as dia, v.total as ventas, 0 as gastos
                from ventas v
                where v.estado = 'DESPACHADA'
                  and v.fecha between :inicio and :fin
                union all
                select cast(m.fecha as date) as dia, 0 as ventas, -(m.monto * m.direccion) as gastos
                from movimientos_financieros m
                where m.tipo in ('GASTO_CAJA', 'ELIMINACION_GASTO_CAJA', 'GASTO_ADMIN', 'ELIMINACION_GASTO_ADMIN')
                  and m.fecha between :inicio and :fin
            ) t
            group by t.dia
            order by t.dia
            """)
    List<Object[]> serieDiariaVentasGastos(@Param("inicio") LocalDateTime inicio, @Param("fin") LocalDateTime fin);

}
