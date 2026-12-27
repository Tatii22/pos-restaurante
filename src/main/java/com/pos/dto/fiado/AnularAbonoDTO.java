package com.pos.dto.fiado;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AnularAbonoDTO(
        @NotBlank(message = "Escribe el motivo")
        @Size(max = 255, message = "El motivo no puede superar 255 caracteres")
        String motivo
) {
}
