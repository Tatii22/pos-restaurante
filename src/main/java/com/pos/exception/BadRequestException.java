package com.pos.exception;

public class BadRequestException extends RuntimeException {

    private final String campo;

    public BadRequestException(String message) {
        this(null, message);
    }

    /** Error de un campo del formulario: el mensaje también sale en {@code fieldErrors}. */
    public BadRequestException(String campo, String message) {
        super(message);
        this.campo = campo;
    }

    public String getCampo() {
        return campo;
    }
}
