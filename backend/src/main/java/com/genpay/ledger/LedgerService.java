package com.genpay.ledger;

import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.account.AccountType;
import com.genpay.common.MoneyUtils;
import com.genpay.common.exception.AccountClosedException;
import com.genpay.common.exception.AccountFrozenException;
import com.genpay.common.exception.InjectedFailureException;
import com.genpay.common.exception.InsufficientFundsException;
import com.genpay.common.exception.ResourceNotFoundException;
import com.genpay.config.FailureInjectionConfig;
import com.genpay.ledger.dto.LedgerEntryInstruction;
import com.genpay.ledger.dto.LedgerStatementEntryResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * The single, authoritative writer of account balances in GenPay.
 * <p>
 * Key Invariants Enforced:
 * 1. Double-Entry: sum(DEBIT) == sum(CREDIT) for every transaction.
 * 2. Append-Only: Ledger entries are never updated or deleted.
 * 3. Non-Negative User Wallets: Standard user balances may never drop below 0.
 * 4. Deterministic Lock Ordering: All accounts are locked in strictly ascending ID order
 *    (e.g., ID 2 before ID 5), eliminating deadlocks when opposite-direction transfers occur simultaneously.
 */
@Service
public class LedgerService {

    private static final Logger log = LoggerFactory.getLogger(LedgerService.class);

    private final AccountRepository accountRepository;
    private final LedgerTransactionRepository transactionRepository;
    private final LedgerEntryRepository entryRepository;
    private final FailureInjectionConfig failureInjectionConfig;

    public LedgerService(AccountRepository accountRepository,
                         LedgerTransactionRepository transactionRepository,
                         LedgerEntryRepository entryRepository,
                         FailureInjectionConfig failureInjectionConfig) {
        this.accountRepository = accountRepository;
        this.transactionRepository = transactionRepository;
        this.entryRepository = entryRepository;
        this.failureInjectionConfig = failureInjectionConfig;
    }

    /**
     * Atomically posts a balanced set of ledger entries and updates cached balances.
     * Guaranteed single choke point for balance mutations.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public LedgerTransaction post(LedgerTransactionType type,
                                  String referenceType,
                                  String referenceId,
                                  String description,
                                  List<LedgerEntryInstruction> instructions) {
        if (instructions == null || instructions.size() < 2) {
            throw new IllegalArgumentException("A double-entry transaction must have at least 2 entries");
        }

        // 1. Double-Entry Invariant Validation: sum(Debits) == sum(Credits)
        long totalDebits = 0L;
        long totalCredits = 0L;
        for (LedgerEntryInstruction inst : instructions) {
            if (inst.direction() == EntryDirection.DEBIT) {
                totalDebits += inst.amountMinor();
            } else {
                totalCredits += inst.amountMinor();
            }
        }

        if (totalDebits != totalCredits) {
            throw new IllegalStateException(String.format(
                    "Ledger transaction unbalanced! Debits=%s, Credits=%s",
                    MoneyUtils.formatInr(totalDebits),
                    MoneyUtils.formatInr(totalCredits)
            ));
        }

        // 2. Deadlock-Free Lock Ordering:
        // Sort account IDs in ascending order so concurrent A->B and B->A acquire locks in identical order.
        List<Long> orderedAccountIds = instructions.stream()
                .map(i -> i.account().getId())
                .distinct()
                .sorted()
                .toList();

        Map<Long, Account> lockedAccounts = new LinkedHashMap<>();
        for (Long accountId : orderedAccountIds) {
            Account locked = accountRepository.findByIdWithLock(accountId)
                    .orElseThrow(() -> new ResourceNotFoundException("Account not found with ID: " + accountId));
            lockedAccounts.put(accountId, locked);
        }

        // 3. Create the parent Ledger Transaction
        LedgerTransaction tx = new LedgerTransaction(type, referenceType, referenceId, description);
        tx = transactionRepository.save(tx);

        // 4. Process instructions and update cached balances
        boolean debited = false;
        List<LedgerEntry> entriesToPersist = new ArrayList<>();

        for (LedgerEntryInstruction instruction : instructions) {
            Account account = lockedAccounts.get(instruction.account().getId());

            if (account.isFrozen()) {
                throw new AccountFrozenException("Account #" + account.getId() + " is frozen and cannot transact.");
            }
            if (account.isClosed()) {
                throw new AccountClosedException("Account #" + account.getId() + " is closed.");
            }

            long currentBalance = account.getBalanceMinor();
            long newBalance;

            if (instruction.direction() == EntryDirection.DEBIT) {
                newBalance = currentBalance - instruction.amountMinor();

                // Non-negative wallet balance invariant (system accounts like SANDBOX_FUNDING are exempt)
                if (account.getType() == AccountType.USER_WALLET && newBalance < 0) {
                    throw new InsufficientFundsException(currentBalance, instruction.amountMinor());
                }

                account.updateCachedBalance(newBalance);
                debited = true;

                // Testing hook: Simulate sudden crash after debit but before credit
                if (failureInjectionConfig.isFailAfterDebit()) {
                    log.warn("TEST HOOK ACTIVATED: Triggering mid-transaction InjectedFailureException after debit");
                    throw new InjectedFailureException("Simulated mid-transaction crash: debited sender, failing before credit");
                }
            } else {
                newBalance = currentBalance + instruction.amountMinor();
                account.updateCachedBalance(newBalance);
            }

            LedgerEntry entry = new LedgerEntry(tx, account, instruction.direction(), instruction.amountMinor());
            entriesToPersist.add(entry);
        }

        // 5. Persist entries and save updated account balances
        entryRepository.saveAll(entriesToPersist);
        accountRepository.saveAll(lockedAccounts.values());

        log.info("Ledger posted tx #{}: type={} amount={} ref={}:{}",
                tx.getId(), type, MoneyUtils.formatInr(totalDebits), referenceType, referenceId);

        return tx;
    }

    /**
     * Retrieves paginated statement entries for an account.
     */
    @Transactional(readOnly = true)
    public Page<LedgerStatementEntryResponse> getStatement(Long accountId, Pageable pageable) {
        return entryRepository.findByAccountIdWithTransaction(accountId, pageable)
                .map(LedgerStatementEntryResponse::from);
    }

    /**
     * Exports full account ledger history as CSV.
     */
    @Transactional(readOnly = true)
    public String exportStatementCsv(Long accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new ResourceNotFoundException("Account not found: " + accountId));

        List<LedgerEntry> entries = entryRepository.findAllByAccountIdAsc(accountId);
        DateTimeFormatter dtf = DateTimeFormatter.ISO_INSTANT;

        StringBuilder sb = new StringBuilder();
        sb.append("EntryID,TransactionID,Date,Type,Direction,AmountINR,AmountPaise,Description,Reference\n");

        for (LedgerEntry e : entries) {
            sb.append(e.getId()).append(",")
                    .append(e.getLedgerTransaction().getId()).append(",")
                    .append(dtf.format(e.getCreatedAt())).append(",")
                    .append(e.getLedgerTransaction().getType()).append(",")
                    .append(e.getDirection()).append(",")
                    .append(e.getAmountMinor() / 100.0).append(",")
                    .append(e.getAmountMinor()).append(",")
                    .append("\"").append(e.getLedgerTransaction().getDescription() != null ? e.getLedgerTransaction().getDescription().replace("\"", "\"\"") : "").append("\",")
                    .append(e.getLedgerTransaction().getReferenceType()).append(":").append(e.getLedgerTransaction().getReferenceId()).append("\n");
        }

        return sb.toString();
    }
}

