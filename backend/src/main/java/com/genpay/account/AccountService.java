package com.genpay.account;

import com.genpay.account.dto.AccountResponse;
import com.genpay.account.dto.AddFundsRequest;
import com.genpay.account.dto.UpdateLimitsRequest;
import com.genpay.common.MoneyUtils;
import com.genpay.common.audit.AuditAction;
import com.genpay.common.audit.AuditService;
import com.genpay.common.exception.AccountClosedException;
import com.genpay.common.exception.AccountFrozenException;
import com.genpay.common.exception.GenPayException;
import com.genpay.common.exception.ResourceNotFoundException;
import com.genpay.ledger.EntryDirection;
import com.genpay.ledger.LedgerService;
import com.genpay.ledger.LedgerTransactionType;
import com.genpay.ledger.dto.LedgerEntryInstruction;
import com.genpay.notification.NotificationService;
import com.genpay.notification.NotificationType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
public class AccountService {

    private static final Logger log = LoggerFactory.getLogger(AccountService.class);

    private static final long SYSTEM_MAX_PER_TXN_MINOR = 10000000L;  // ₹100,000.00
    private static final long SYSTEM_MAX_DAILY_SEND_MINOR = 20000000L; // ₹200,000.00

    private final AccountRepository accountRepository;
    private final LedgerService ledgerService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    @Value("${genpay.faucet.fixed-credit-minor:100000}")
    private long faucetFixedCreditMinor;

    @Value("${genpay.faucet.daily-cap-minor:500000}")
    private long faucetDailyCapMinor;

    public AccountService(AccountRepository accountRepository,
                          LedgerService ledgerService,
                          NotificationService notificationService,
                          AuditService auditService) {
        this.accountRepository = accountRepository;
        this.ledgerService = ledgerService;
        this.notificationService = notificationService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public AccountResponse getMyAccount(Long userId) {
        Account account = getAccountByUserId(userId);
        return AccountResponse.from(account);
    }

    @Transactional
    public AccountResponse updateLimits(Long userId, UpdateLimitsRequest request) {
        Account account = getAccountByUserId(userId);

        if (account.isFrozen()) {
            throw new AccountFrozenException("Cannot modify limits on a frozen account");
        }
        if (account.isClosed()) {
            throw new AccountClosedException("Cannot modify limits on a closed account");
        }

        if (request.perTxnLimitMinor() != null) {
            if (request.perTxnLimitMinor() > SYSTEM_MAX_PER_TXN_MINOR) {
                throw new GenPayException("LIMIT_EXCEEDS_MAXIMUM",
                        "Per-transaction limit cannot exceed platform ceiling of " + MoneyUtils.formatInr(SYSTEM_MAX_PER_TXN_MINOR),
                        HttpStatus.BAD_REQUEST);
            }
            account.setPerTxnLimitMinor(request.perTxnLimitMinor());
        }

        if (request.dailyLimitMinor() != null) {
            if (request.dailyLimitMinor() > SYSTEM_MAX_DAILY_SEND_MINOR) {
                throw new GenPayException("LIMIT_EXCEEDS_MAXIMUM",
                        "Daily limit cannot exceed platform ceiling of " + MoneyUtils.formatInr(SYSTEM_MAX_DAILY_SEND_MINOR),
                        HttpStatus.BAD_REQUEST);
            }
            account.setDailyLimitMinor(request.dailyLimitMinor());
        }

        account = accountRepository.save(account);
        auditService.record(userId, AuditAction.LIMITS_UPDATED, "ACCOUNT", account.getId().toString(),
                "Updated perTxn: " + account.getPerTxnLimitMinor() + ", daily: " + account.getDailyLimitMinor());

        return AccountResponse.from(account);
    }

    @Transactional
    public void closeAccount(Long userId) {
        Account account = getAccountByUserId(userId);

        if (account.isClosed()) {
            throw new AccountClosedException("Account is already closed");
        }
        if (account.getBalanceMinor() != 0) {
            throw new AccountClosedException(String.format(
                    "Cannot close account with non-zero balance (%s). Balance must be zero.",
                    MoneyUtils.formatInr(account.getBalanceMinor())
            ));
        }

        account.setStatus(AccountStatus.CLOSED);
        accountRepository.save(account);

        auditService.record(userId, AuditAction.ACCOUNT_CLOSED, "ACCOUNT", account.getId().toString(), "Account closed by user");
        notificationService.send(userId, NotificationType.ACCOUNT_STATUS, "Your GenPay wallet account has been closed.", account.getId().toString());
    }

    /**
     * Credits simulated test money to the user's wallet via double-entry ledger.
     * Debits SANDBOX_FUNDING and Credits USER_WALLET.
     */
    @Transactional
    public AccountResponse addTestFunds(Long userId, AddFundsRequest request) {
        Account userAccount = getAccountByUserId(userId);

        if (userAccount.isFrozen()) {
            throw new AccountFrozenException("Cannot add test funds to a frozen account");
        }
        if (userAccount.isClosed()) {
            throw new AccountClosedException("Cannot add test funds to a closed account");
        }

        long creditAmount = (request != null && request.amountMinor() != null && request.amountMinor() > 0)
                ? request.amountMinor()
                : faucetFixedCreditMinor;

        // Obtain System SANDBOX_FUNDING account (ID 1)
        Account systemFundingAccount = accountRepository.findById(1L)
                .orElseThrow(() -> new IllegalStateException("System funding account not initialized"));

        // Single writer: All balance changes flow through LedgerService.post(...)
        List<LedgerEntryInstruction> instructions = List.of(
                new LedgerEntryInstruction(systemFundingAccount, EntryDirection.DEBIT, creditAmount),
                new LedgerEntryInstruction(userAccount, EntryDirection.CREDIT, creditAmount)
        );

        ledgerService.post(
                LedgerTransactionType.FUNDING,
                "FAUCET",
                userAccount.getId().toString(),
                "Sandbox faucet test credit: " + MoneyUtils.formatInr(creditAmount),
                instructions
        );

        auditService.record(userId, AuditAction.FAUCET_CLAIM, "ACCOUNT", userAccount.getId().toString(),
                "Claimed faucet amount: " + MoneyUtils.formatInr(creditAmount));

        notificationService.send(
                userId,
                NotificationType.FAUCET_CREDITED,
                "Sandbox faucet: " + MoneyUtils.formatInr(creditAmount) + " credited to your wallet.",
                userAccount.getId().toString()
        );

        // Re-read fresh state
        Account updatedAccount = accountRepository.findById(userAccount.getId()).orElse(userAccount);
        return AccountResponse.from(updatedAccount);
    }

    public Account getAccountByUserId(Long userId) {
        return accountRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Wallet account not found for user ID: " + userId));
    }
}

