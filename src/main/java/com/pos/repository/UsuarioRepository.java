package com.pos.repository;

import com.pos.entity.TurnoCaja;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

import com.pos.entity.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    Optional<Usuario> findByUsername(String username);

    boolean existsByRol_Nombre(String rolNombre);

    boolean existsByUsername(String username);

    // ─── Meseros temporales ─────────────────────────────────────────

    List<Usuario> findByTurnoAndTemporalTrueOrderByIdAsc(TurnoCaja turno);

    List<Usuario> findByTurnoAndTemporalTrueAndActivoTrueOrderByNombreVisibleAsc(TurnoCaja turno);

    boolean existsByTurnoAndTemporalTrueAndNombreVisibleIgnoreCase(TurnoCaja turno, String nombreVisible);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from Usuario u where u.id = :id")
    Optional<Usuario> findByIdForUpdate(@Param("id") Long id);
}
