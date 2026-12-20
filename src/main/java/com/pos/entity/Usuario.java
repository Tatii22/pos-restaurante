package com.pos.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "usuarios")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 100)
    private String username;

    @Column(nullable = false)
    @JsonIgnore
    private String password;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "rol_id", nullable = false)
    private Rol rol;

    @Column(nullable = false)
    @Builder.Default
    private Boolean activo = true;

    /** Mesero del día creado por la caja; entra con PIN y se desactiva al cerrar su turno. */
    @Column(nullable = false)
    @Builder.Default
    private Boolean temporal = false;

    /** Nombre para mostrar (meseros temporales). Si es null se muestra el username. */
    @Column(name = "nombre_visible", length = 60)
    private String nombreVisible;

    /** Turno en el que se creó el mesero temporal. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "turno_id")
    @JsonIgnore
    private TurnoCaja turno;

    /** Intentos de PIN fallidos seguidos (meseros temporales). */
    @Column(name = "intentos_fallidos", nullable = false)
    @Builder.Default
    private Integer intentosFallidos = 0;

    @Column(name = "bloqueado_hasta")
    private LocalDateTime bloqueadoHasta;

    /** Nombre del usuario para tickets y pantallas. */
    public String nombreParaMostrar() {
        return nombreVisible != null && !nombreVisible.isBlank() ? nombreVisible : username;
    }

    public boolean esTemporal() {
        return Boolean.TRUE.equals(temporal);
    }
}
