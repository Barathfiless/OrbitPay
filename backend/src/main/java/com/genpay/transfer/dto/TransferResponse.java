package com.genpay.transfer.dto;

import com.genpay.common.MoneyUtils;
import com.genpay.transfer.Transfer;
import com.genpay.transfer.TransferFailureCode;
import com.genpay.transfer.TransferStatus;

import java.time.Instant;

public record TransferResponse(
        Long id,
        Long senderAccountId,
        String senderPaymentId,
        String senderName,
        Long receiverAccountId,
        String receiverPaymentId,
        String receiverName,
        long amountMinor,
        String formattedAmount,
        String note,
        TransferStatus status,
        TransferFailureCode failureCode,
        Long ledgerTransactionId,
        String idempotencyKey,
        Instant createdAt,
        Instant completedAt
) {
    public static TransferResponse from(Transfer t,
                                       String senderPaymentId,
                                       String senderName,
                                       String receiverPaymentId,
                                       String receiverName) {
        return new TransferResponse(
                t.getId(),
                t.getSenderAccountId(),
                senderPaymentId,
                senderName,
                t.getReceiverAccountId(),
                receiverPaymentId,
                receiverName,
                t.getAmountMinor(),
                MoneyUtils.formatInr(t.getAmountMinor()),
                t.getNote(),
                t.getStatus(),
                t.getFailureCode(),
                t.getLedgerTransactionId(),
                t.getIdempotencyKey(),
                t.getCreatedAt(),
                t.getCompletedAt()
        );
    }
}

