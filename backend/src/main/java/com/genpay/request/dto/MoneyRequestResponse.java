package com.genpay.request.dto;

import com.genpay.common.MoneyUtils;
import com.genpay.request.MoneyRequest;
import com.genpay.request.RequestStatus;

import java.time.Instant;

public record MoneyRequestResponse(
        Long id,
        Long requesterAccountId,
        String requesterPaymentId,
        String requesterName,
        Long payerAccountId,
        String payerPaymentId,
        String payerName,
        long amountMinor,
        String formattedAmount,
        String note,
        RequestStatus status,
        Long transferId,
        Instant expiresAt,
        Instant createdAt
) {
    public static MoneyRequestResponse from(MoneyRequest r,
                                            String requesterPaymentId,
                                            String requesterName,
                                            String payerPaymentId,
                                            String payerName) {
        return new MoneyRequestResponse(
                r.getId(),
                r.getRequesterAccountId(),
                requesterPaymentId,
                requesterName,
                r.getPayerAccountId(),
                payerPaymentId,
                payerName,
                r.getAmountMinor(),
                MoneyUtils.formatInr(r.getAmountMinor()),
                r.getNote(),
                r.getStatus(),
                r.getTransferId(),
                r.getExpiresAt(),
                r.getCreatedAt()
        );
    }
}

