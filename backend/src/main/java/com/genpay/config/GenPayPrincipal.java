package com.genpay.config;

import java.io.Serializable;

public record GenPayPrincipal(
        Long userId,
        String email,
        String role
) implements Serializable {
}

