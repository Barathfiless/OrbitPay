package com.genpay.orbit.dto;

public record StartOrbitSessionRequest(
        String sessionKey,
        String phoneNumber,
        boolean autoKickoff
) {
}
