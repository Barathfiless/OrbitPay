package com.genpay.orbit.dto;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public record OrbitSmsMessageDto(
        Long id,
        String sender,
        String body,
        boolean masked,
        String menuState,
        List<OrbitMenuOption> options,
        Map<String, Object> metadata,
        Instant createdAt
) {
}
