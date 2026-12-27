package com.pos.dto.usuario;

import com.pos.entity.Usuario;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class UsuarioResponseDTO {

    private Long id;
    private String username;
    private String rol;
    private Boolean activo;
    /** Mesero temporal creado por la caja (solo lectura para el ADMIN). */
    private Boolean temporal;
    private String nombreVisible;
    private Long turnoId;
    /** Número del turno para mostrar (el id es interno). */
    private Integer turnoNumero;
    private LocalDateTime turnoFechaApertura;

    /** Debe llamarse dentro de una transacción si el usuario es temporal (turno es LAZY). */
    public static UsuarioResponseDTO de(Usuario u) {
        return new UsuarioResponseDTO(
                u.getId(),
                u.getUsername(),
                u.getRol() != null && u.getRol().getNombre() != null ? u.getRol().getNombre() : "SIN_ROL",
                Boolean.TRUE.equals(u.getActivo()),
                u.esTemporal(),
                u.getNombreVisible(),
                u.getTurno() != null ? u.getTurno().getId() : null,
                u.getTurno() != null ? u.getTurno().getNumeroTurno() : null,
                u.getTurno() != null ? u.getTurno().getFechaApertura() : null);
    }
}
