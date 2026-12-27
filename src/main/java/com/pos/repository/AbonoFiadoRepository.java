package com.pos.repository;

import com.pos.entity.Venta;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;
import java.util.Set;
import com.pos.entity.AbonoFiado;
import com.pos.entity.Cliente;
import com.pos.entity.TurnoCaja;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface AbonoFiadoRepository extends JpaRepository<AbonoFiado, Long> {
    List<AbonoFiado> findByClienteOrderByFechaDesc(Cliente cliente);
    List<AbonoFiado> findByTurnoAndFechaAnulacionIsNullOrderByFechaAsc(TurnoCaja turno);
    List<AbonoFiado> findByFechaBetweenAndFechaAnulacionIsNullOrderByFechaAsc(LocalDateTime inicio, LocalDateTime fin);
    List<AbonoFiado> findByVentaAndFechaAnulacionIsNull(Venta venta);

    @EntityGraph(attributePaths = {"cliente", "usuario", "turno"})
    Optional<AbonoFiado> findByClaveIdempotencia(String claveIdempotencia);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from AbonoFiado a where a.id = :id")
    Optional<AbonoFiado> findByIdForUpdate(@Param("id") Long id);

    /**
     * Abonos a la deuda (tienen movimiento propio). Los iniciales se registran con
     * el movimiento de su venta, también los anteriores a la columna venta_id.
     */
    @Query("select distinct m.abonoFiado.id from MovimientoFinanciero m where m.abonoFiado.cliente = :cliente")
    Set<Long> findIdsAbonosADeuda(@Param("cliente") Cliente cliente);
}
