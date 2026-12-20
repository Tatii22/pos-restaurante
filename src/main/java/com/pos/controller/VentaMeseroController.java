package com.pos.controller;

import com.pos.dto.venta.ConfirmacionEntregaResponseDTO;
import com.pos.dto.venta.ConfirmarEntregaMeseroDTO;
import com.pos.dto.venta.FiltroPagoMesero;
import com.pos.dto.venta.MeseroPendientesDTO;
import com.pos.dto.venta.MisPedidosResponseDTO;
import com.pos.dto.venta.PendientesMeseroPaginaDTO;
import com.pos.entity.Usuario;
import com.pos.exception.BadRequestException;
import com.pos.service.ActorResolver;
import com.pos.service.venta.VentaMeseroService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/ventas")
@RequiredArgsConstructor
@Tag(name = "Ventas de mesero", description = "Confirmación de efectivo y transferencias de los meseros")
public class VentaMeseroController {

    private final VentaMeseroService ventaMeseroService;
    private final ActorResolver actorResolver;

    @PreAuthorize("hasRole('CAJA')")
    @GetMapping("/meseros/pendientes")
    @Operation(summary = "Resumen de pendientes por mesero (sin la lista de ventas)")
    public ResponseEntity<List<MeseroPendientesDTO>> pendientes() {
        return ResponseEntity.ok(ventaMeseroService.resumenPendientes());
    }

    @PreAuthorize("hasRole('CAJA')")
    @GetMapping("/meseros/{usuarioId}/pendientes")
    @Operation(summary = "Ventas pendientes de un mesero, paginadas y filtradas por forma de pago")
    public ResponseEntity<PendientesMeseroPaginaDTO> pendientesDeMesero(
            @PathVariable Long usuarioId,
            @RequestParam(defaultValue = "TODAS") FiltroPagoMesero tipo,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(ventaMeseroService.pendientesDeMesero(usuarioId, tipo, page, size));
    }

    @PreAuthorize("hasRole('CAJA')")
    @PostMapping("/meseros/confirmar")
    @Operation(summary = "Confirmar ventas de mesero (por ids o todas las de un mesero)")
    public ResponseEntity<ConfirmacionEntregaResponseDTO> confirmar(
            @RequestBody ConfirmarEntregaMeseroDTO dto
    ) {
        return ResponseEntity.ok(ventaMeseroService.confirmar(dto, actorActual()));
    }

    @PreAuthorize("hasRole('MESERO')")
    @GetMapping("/mis-pedidos")
    @Operation(summary = "Ventas del mesero autenticado en el turno abierto")
    public ResponseEntity<MisPedidosResponseDTO> misPedidos() {
        return ResponseEntity.ok(ventaMeseroService.misPedidos(actorActual()));
    }

    private Usuario actorActual() {
        Usuario usuario = actorResolver.currentActorOrNull();
        if (usuario == null) {
            throw new BadRequestException("Usuario no encontrado");
        }
        return usuario;
    }
}
