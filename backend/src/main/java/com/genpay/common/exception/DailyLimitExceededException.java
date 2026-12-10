package com.genpay.common.exception;

import com.genpay.common.MoneyUtils;
import org.springframework.http.HttpStatus;

public class DailyLimitExceededException extends GenPayException {
    public DailyLimitExceededException(long dailyLimitMinor, long attemptedTotalMinor) {
        super(
                "DAILY_LIMIT_EXCEEDED",
                String.format("Transfer exceeds configured daily send limit of %s (attempted total today: %s)",
                        MoneyUtils.formatInr(dailyLimitMinor),
                        MoneyUtils.formatInr(attemptedTotalMinor)),
                HttpStatus.BAD_REQUEST,
                java.util.Map.of("dailyLimitMinor", dailyLimitMinor, "attemptedTotalMinor", attemptedTotalMinor)
        );
    }
}

