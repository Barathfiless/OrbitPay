package com.genpay.mail.dto;

import com.genpay.user.UserRole;

public record MailContactDto(
        Long userId,
        String displayName,
        String email,
        UserRole role,
        String bankName
) {
}
