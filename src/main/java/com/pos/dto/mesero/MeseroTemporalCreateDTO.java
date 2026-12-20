package com.pos.dto.mesero;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record MeseroTemporalCreateDTO(
        @NotBlank(message = "El nombre es obligatorio")
        @Size(max = 60, message = "El nombre no puede superar 60 caracteres")
        String nombre
) {
}
