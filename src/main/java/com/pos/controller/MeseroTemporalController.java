package com.pos.controller;

import com.pos.dto.mesero.MeseroPinDTO;
import com.pos.dto.mesero.MeseroTemporalCreadoDTO;
import com.pos.dto.mesero.MeseroTemporalCreateDTO;
import com.pos.dto.mesero.MeseroTemporalDTO;
import com.pos.entity.Usuario;
import com.pos.exception.BadRequestException;
import com.pos.service.ActorResolver;
import com.pos.service.MeseroTemporalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/meseros-temporales")
@RequiredArgsConstructor
@PreAuthorize("hasRole('CAJA')")
@Tag(name = "Meseros temporales", description = "Meseros del día creados por la caja (entran con PIN)")
public class MeseroTemporalController {

    private final MeseroTemporalService meseroTemporalService;
    private final ActorResolver actorResolver;

    @PostMapping
    @Operation(summary = "Crear mesero temporal en el turno abierto (devuelve el PIN una sola vez)")
    public ResponseEntity<MeseroTemporalCreadoDTO> crear(@Valid @RequestBody MeseroTemporalCreateDTO dto) {
        return ResponseEntity.ok(meseroTemporalService.crear(dto.nombre(), actorActual()));
    }

    @GetMapping
    @Operation(summary = "Meseros temporales del turno abierto")
    public ResponseEntity<List<MeseroTemporalDTO>> listar() {
        return ResponseEntity.ok(meseroTemporalService.listarDelTurno());
    }

    @PostMapping("/{id}/regenerar-pin")
    @Operation(summary = "Generar un PIN nuevo (también desbloquea)")
    public ResponseEntity<MeseroPinDTO> regenerarPin(@PathVariable Long id) {
        return ResponseEntity.ok(meseroTemporalService.regenerarPin(id, actorActual()));
    }

    @PostMapping("/{id}/desactivar")
    @Operation(summary = "Desactivar mesero temporal")
    public ResponseEntity<Void> desactivar(@PathVariable Long id) {
        meseroTemporalService.desactivar(id, actorActual());
        return ResponseEntity.noContent().build();
    }

    private Usuario actorActual() {
        Usuario usuario = actorResolver.currentActorOrNull();
        if (usuario == null) {
            throw new BadRequestException("Usuario no encontrado");
        }
        return usuario;
    }
}
