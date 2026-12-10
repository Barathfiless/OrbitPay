package com.genpay.common.exception;

import com.genpay.common.CorrelationIdFilter;
import com.genpay.common.ErrorResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.HashMap;
import java.util.Map;

/**
 * Centralized exception handler providing consistent RFC-compliant JSON responses.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(GenPayException.class)
    public ResponseEntity<ErrorResponse> handleGenPayException(GenPayException ex) {
        String correlationId = CorrelationIdFilter.getCurrentCorrelationId();
        log.warn("Domain exception [{}]: {} (Correlation: {})", ex.getCode(), ex.getMessage(), correlationId);

        ErrorResponse body = ErrorResponse.of(ex.getCode(), ex.getMessage(), ex.getDetails(), correlationId);
        return ResponseEntity.status(ex.getStatus()).body(body);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidationException(MethodArgumentNotValidException ex) {
        String correlationId = CorrelationIdFilter.getCurrentCorrelationId();
        Map<String, String> fieldErrors = new HashMap<>();
        for (FieldError fe : ex.getBindingResult().getFieldErrors()) {
            fieldErrors.put(fe.getField(), fe.getDefaultMessage());
        }

        ErrorResponse body = ErrorResponse.of(
                "VALIDATION_FAILED",
                "Validation failed for one or more fields",
                fieldErrors,
                correlationId
        );
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ErrorResponse> handleBadCredentials(BadCredentialsException ex) {
        String correlationId = CorrelationIdFilter.getCurrentCorrelationId();
        ErrorResponse body = ErrorResponse.of(
                "INVALID_CREDENTIALS",
                "Invalid email or password",
                null,
                correlationId
        );
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(body);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> handleAccessDenied(AccessDeniedException ex) {
        String correlationId = CorrelationIdFilter.getCurrentCorrelationId();
        ErrorResponse body = ErrorResponse.of(
                "FORBIDDEN",
                "You do not have permission to perform this action",
                null,
                correlationId
        );
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(body);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResponse> handleNotFound(NoResourceFoundException ex) {
        String correlationId = CorrelationIdFilter.getCurrentCorrelationId();
        ErrorResponse body = ErrorResponse.of(
                "NOT_FOUND",
                "Endpoint not found: " + ex.getResourcePath(),
                null,
                correlationId
        );
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(body);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleUnhandledException(Exception ex) {
        String correlationId = CorrelationIdFilter.getCurrentCorrelationId();
        log.error("Unhandled internal server error (Correlation: {})", correlationId, ex);

        ErrorResponse body = ErrorResponse.of(
                "INTERNAL_SERVER_ERROR",
                "An unexpected server error occurred. Please quote the correlation ID.",
                null,
                correlationId
        );
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body);
    }
}

