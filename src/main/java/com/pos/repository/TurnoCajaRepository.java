package com.pos.repository;

import com.pos.entity.TurnoCaja;
import com.pos.entity.EstadoTurno;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.time.LocalDateTime;

public interface TurnoCajaRepository extends JpaRepository<TurnoCaja, Long> {

    // 🔴 Regla clave: solo puede existir UN turno ABIERTO
    Optional<TurnoCaja> findByEstado(EstadoTurno estado);

    
    Optional<TurnoCaja> findByEstadoIn(List<EstadoTurno> estados);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select t
            from TurnoCaja t
            where t.estado in :estados
            """)
    Optional<TurnoCaja> findByEstadoInForUpdate(List<EstadoTurno> estados);

    /**
     * Bloquea el turno abierto. Toda operación que mueva dinero o inventario debe llamarlo como
     * PRIMERA consulta de su transacción: así se ejecutan de una en una, leen los datos ya
     * confirmados y no se bloquean entre sí (deadlock) al tomar el turno a mitad de camino.
     */
    default Optional<TurnoCaja> bloquearTurnoAbierto() {
        return findByEstadoInForUpdate(List.of(EstadoTurno.ABIERTO));
    }

    boolean existsByEstadoIn(List<EstadoTurno> estados);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select t
            from TurnoCaja t
            where t.id = :id
            """)
    Optional<TurnoCaja> findByIdForUpdate(Long id);

    // 🟢 Para saber si ya hay turno abierto
    boolean existsByEstado(EstadoTurno estado);

    List<TurnoCaja> findByFechaAperturaBetweenOrderByFechaAperturaDesc(LocalDateTime inicio, LocalDateTime fin);

    List<TurnoCaja> findByEstadoAndFechaCierreBetween(EstadoTurno estado, LocalDateTime inicio, LocalDateTime fin);

    /**
     * Turnos cerrados cuya apertura cae en el rango.
     * Criterio unificado con listarPorRango para que Dashboard y Turnos
     * sumen exactamente los mismos turnos dado el mismo rango de fechas.
     */
    List<TurnoCaja> findByEstadoAndFechaAperturaBetween(EstadoTurno estado, LocalDateTime inicio, LocalDateTime fin);

    /** Último número de turno entre dos instantes; el rango lo calcula Java para no depender de la zona de la BD. */
    @Query("select coalesce(max(t.numeroTurno), 0) from TurnoCaja t where t.fechaApertura >= :desde and t.fechaApertura < :hasta")
    int findMaxNumeroTurno(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);
}
