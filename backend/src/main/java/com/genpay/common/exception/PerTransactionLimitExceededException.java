package com.genpay.common.exception;

import com.genpay.common.MoneyUtils;
import org.springframework.http.HttpStatus;

public class PerTransactionLimitExceededException extends GenPayException {
    public PerTransactionLimitExceededException(long limitMinor, long requestedAmountMinor) {
        super(
                "PER_TXN_LIMIT_EXCEEDED",
                String.format("Transfer amount (%s) exceeds per-transaction limit of %s",
                        MoneyUtils.formatInr(requestedAmountMinor),
                        MoneyUtils.formatInr(limitMinor)),
                HttpStatus.BAD_REQUEST,
                java.util.Map.of("perTxnLimitMinor", limitMinor, "requestedAmountMinor", requestedAmountMinor)
        );
    }
}

