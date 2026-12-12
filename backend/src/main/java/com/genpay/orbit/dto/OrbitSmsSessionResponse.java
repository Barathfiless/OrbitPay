package com.genpay.orbit.dto;

import java.util.List;

public record OrbitSmsSessionResponse(
        String sessionKey,
        String phoneNumber,
        String accountHolderName,
        String state,
        boolean pinInputExpected,
        List<OrbitMenuOption> activeOptions,
        List<OrbitSmsMessageDto> messages
) {
}
