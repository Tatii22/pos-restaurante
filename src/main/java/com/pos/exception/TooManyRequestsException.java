package com.pos.exception;

/** 429: demasiados intentos (p. ej. PIN de mesero bloqueado temporalmente). */
public class TooManyRequestsException extends RuntimeException {
    public TooManyRequestsException(String message) {
        super(message);
    }
}
