package com.pos.controller.report;

import com.pos.dto.report.SerieDiariaDTO;
import com.pos.service.report.ReporteSerieDiariaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/reportes/serie-diaria")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class ReporteSerieDiariaController {

    private final ReporteSerieDiariaService serieDiariaService;

    @GetMapping
    public ResponseEntity<List<SerieDiariaDTO>> obtener(
            @RequestParam LocalDate fechaInicio,
            @RequestParam LocalDate fechaFin
    ) {
        return ResponseEntity.ok(serieDiariaService.generar(fechaInicio, fechaFin));
    }
}
