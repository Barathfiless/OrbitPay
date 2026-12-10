package com.genpay.ledger.dto;

import com.genpay.common.MoneyUtils;
import com.genpay.ledger.EntryDirection;
import com.genpay.ledger.LedgerEntry;
import com.genpay.ledger.LedgerTransactionType;

import java.time.Instant;

public record LedgerStatementEntryResponse(
        Long id,
        Long transactionId,
        LedgerTransactionType type,
        EntryDirection direction,
        long amountMinor,
        String formattedAmount,
        String description,
        String referenceType,
        String referenceId,
        Instant createdAt
) {
    public static LedgerStatementEntryResponse from(LedgerEntry entry) {
        return new LedgerStatementEntryResponse(
                entry.getId(),
                entry.getLedgerTransaction().getId(),
                entry.getLedgerTransaction().getType(),
                entry.getDirection(),
                entry.getAmountMinor(),
                MoneyUtils.formatInr(entry.getAmountMinor()),
                entry.getLedgerTransaction().getDescription(),
                entry.getLedgerTransaction().getReferenceType(),
                entry.getLedgerTransaction().getReferenceId(),
                entry.getCreatedAt()
        );
    }
}

