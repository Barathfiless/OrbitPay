package com.genpay.auth.dto;

import com.genpay.account.dto.AccountResponse;
import com.genpay.user.dto.UserProfileResponse;

public record AuthResponse(
        String token,
        UserProfileResponse user,
        AccountResponse account
) {
}

