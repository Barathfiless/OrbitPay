package com.genpay.transfer;

import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.account.AccountStatus;
import com.genpay.admin.PlatformSetting;
import com.genpay.admin.PlatformSettingRepository;
import com.genpay.bank.Bank;
import com.genpay.bank.BankAccountRequest;
import com.genpay.bank.BankAccountRequestRepository;
import com.genpay.bank.BankAccountRequestStatus;
import com.genpay.bank.BankRepository;
import com.genpay.bank.BankStatus;
import com.genpay.common.MoneyUtils;
import com.genpay.common.audit.AuditAction;
import com.genpay.common.audit.AuditService;
import com.genpay.common.exception.*;
import com.genpay.idempotency.IdempotencyService;
import com.genpay.ledger.EntryDirection;
import com.genpay.ledger.LedgerService;
import com.genpay.ledger.LedgerTransaction;
import com.genpay.ledger.LedgerTransactionType;
import com.genpay.ledger.dto.LedgerEntryInstruction;
import com.genpay.notification.NotificationService;
import com.genpay.notification.NotificationType;
import com.genpay.realtime.RealtimeMessagingService;
import com.genpay.transfer.dto.CreateTransferRequest;
import com.genpay.transfer.dto.TransferResponse;
import com.genpay.upi.UpiProfile;
import com.genpay.upi.UpiProfileRepository;
import com.genpay.user.User;
import com.genpay.user.UserRepository;
import com.genpay.user.UserRole;
import com.genpay.user.UserStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
public class TransferService {

    private static final Logger log = LoggerFactory.getLogger(TransferService.class);

    private final TransferRepository transferRepository;
    private final AccountRepository accountRepository;
    private final UserRepository userRepository;
    private final LedgerService ledgerService;
    private final IdempotencyService idempotencyService;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final PasswordEncoder passwordEncoder;
    private final BankRepository bankRepository;
    private final BankAccountRequestRepository bankAccountRequestRepository;
    private final UpiProfileRepository upiProfileRepository;
    private final PlatformSettingRepository platformSettingRepository;
    private final RealtimeMessagingService realtimeMessagingService;

    @Value("${genpay.security.pin-max-attempts:5}")
    private int pinMaxAttempts;

    @Value("${genpay.security.pin-lockout-minutes:15}")
    private int pinLockoutMinutes;

    public TransferService(TransferRepository transferRepository,
                           AccountRepository accountRepository,
                           UserRepository userRepository,
                           LedgerService ledgerService,
                           IdempotencyService idempotencyService,
                           NotificationService notificationService,
                           AuditService auditService,
                           PasswordEncoder passwordEncoder,
                           BankRepository bankRepository,
                           BankAccountRequestRepository bankAccountRequestRepository,
                           UpiProfileRepository upiProfileRepository,
                           PlatformSettingRepository platformSettingRepository,
                           RealtimeMessagingService realtimeMessagingService) {
        this.transferRepository = transferRepository;
        this.accountRepository = accountRepository;
        this.userRepository = userRepository;
        this.ledgerService = ledgerService;
        this.idempotencyService = idempotencyService;
        this.notificationService = notificationService;
        this.auditService = auditService;
        this.passwordEncoder = passwordEncoder;
        this.bankRepository = bankRepository;
        this.bankAccountRequestRepository = bankAccountRequestRepository;
        this.upiProfileRepository = upiProfileRepository;
        this.platformSettingRepository = platformSettingRepository;
        this.realtimeMessagingService = realtimeMessagingService;
    }

    /**
     * Executes a peer-to-peer transfer with idempotency protection and atomic double-entry ledger mutation.
     */
    public TransferResponse sendMoney(Long senderUserId, String idempotencyKey, CreateTransferRequest request) {
        return idempotencyService.execute(
                senderUserId,
                idempotencyKey,
                "/api/transfers",
                request,
                TransferResponse.class,
                () -> executeTransferInternal(senderUserId, idempotencyKey, request)
        );
    }

    @Transactional
    public TransferResponse executeTransferInternal(Long senderUserId, String idempotencyKey, CreateTransferRequest request) {
        // 1. PIN verification and Lockout management
        User senderUser = userRepository.findById(senderUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Sender user not found: " + senderUserId));

        if (senderUser.getStatus() == UserStatus.TERMINATED) {
            throw new GenPayException("USER_TERMINATED", "Your account has been terminated by Super Admin.", HttpStatus.FORBIDDEN);
        }

        assertUserBankOperational(senderUserId);

        if (!senderUser.isPinSet()) {
            throw new PinNotSetException();
        }
        if (senderUser.isPinLocked()) {
            throw new PinLockedException(senderUser.getPinLockedUntil());
        }

        if (!passwordEncoder.matches(request.pin(), senderUser.getPinHash())) {
            senderUser.incrementPinFailure(pinMaxAttempts, pinLockoutMinutes);
            userRepository.save(senderUser);

            if (senderUser.isPinLocked()) {
                auditService.record(senderUserId, AuditAction.PIN_LOCKED, "USER", senderUserId.toString(),
                        "PIN locked after " + pinMaxAttempts + " failed attempts");
                throw new PinLockedException(senderUser.getPinLockedUntil());
            }

            int attemptsRemaining = Math.max(0, pinMaxAttempts - senderUser.getPinFailedAttempts());
            throw new InvalidPinException(attemptsRemaining);
        }

        // Reset failed PIN attempts on successful verification
        senderUser.resetPinFailures();
        userRepository.save(senderUser);

        // 2. Validate Recipient
        String recipientPaymentId = request.recipientPaymentId().trim().toLowerCase();
        User recipientUser = userRepository.findByPaymentIdOrEmail(recipientPaymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Recipient not found matching: " + request.recipientPaymentId()));

        if (senderUserId.equals(recipientUser.getId())) {
            throw new SelfTransferException();
        }

        if (recipientUser.getStatus() == UserStatus.TERMINATED) {
            throw new GenPayException("RECIPIENT_TERMINATED", "Recipient account has been terminated.", HttpStatus.FORBIDDEN);
        }

        // 3. Validate Accounts
        Account senderAccount = accountRepository.findByUserId(senderUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Sender wallet not found"));
        Account receiverAccount = accountRepository.findByUserId(recipientUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Receiver wallet not found"));

        if (senderAccount.isFrozen()) {
            if (senderAccount.getFrozenUntil() != null && Instant.now().isAfter(senderAccount.getFrozenUntil())) {
                senderAccount.setStatus(AccountStatus.ACTIVE);
                senderAccount.setFreezeType(null);
                senderAccount.setFreezeReason(null);
                senderAccount.setFrozenUntil(null);
                senderAccount = accountRepository.save(senderAccount);
            } else {
                String msg = "Your account is frozen and cannot send transfers";
                if (senderAccount.getFreezeReason() != null && !senderAccount.getFreezeReason().isBlank()) {
                    msg = msg + ": " + senderAccount.getFreezeReason();
                }
                throw new AccountFrozenException(msg);
            }
        }
        if (receiverAccount.isFrozen()) {
            throw new AccountFrozenException("Recipient account is frozen and cannot receive transfers");
        }
        if (senderAccount.isClosed()) {
            throw new AccountClosedException("Your account is closed");
        }
        if (receiverAccount.isClosed()) {
            throw new AccountClosedException("Recipient account is closed");
        }

        // 4. Validate Limits
        long amount = request.amountMinor();
        if (amount > senderAccount.getPerTxnLimitMinor()) {
            throw new PerTransactionLimitExceededException(senderAccount.getPerTxnLimitMinor(), amount);
        }

        Instant startOfDay = LocalDate.now(ZoneOffset.UTC).atStartOfDay(ZoneOffset.UTC).toInstant();
        long sentToday = transferRepository.sumCompletedAmountSentToday(senderAccount.getId(), startOfDay);
        if (sentToday + amount > senderAccount.getDailyLimitMinor()) {
            throw new DailyLimitExceededException(senderAccount.getDailyLimitMinor(), sentToday + amount);
        }

        // 5. Validate Balance
        if (senderAccount.getBalanceMinor() < amount) {
            throw new InsufficientFundsException(senderAccount.getBalanceMinor(), amount);
        }

        // 6. Create Transfer entity in CREATED status
        Transfer transfer = new Transfer(
                senderAccount.getId(),
                receiverAccount.getId(),
                amount,
                request.note(),
                idempotencyKey != null ? idempotencyKey : java.util.UUID.randomUUID().toString()
        );
        transfer = transferRepository.save(transfer);

        // 7. Post double-entry ledger entries via LedgerService (the only balance mutator)
        List<LedgerEntryInstruction> instructions = List.of(
                new LedgerEntryInstruction(senderAccount, EntryDirection.DEBIT, amount),
                new LedgerEntryInstruction(receiverAccount, EntryDirection.CREDIT, amount)
        );

        LedgerTransaction ledgerTx = ledgerService.post(
                LedgerTransactionType.TRANSFER,
                "TRANSFER",
                transfer.getId().toString(),
                "P2P Transfer to " + recipientUser.getPaymentId() + (request.note() != null ? ": " + request.note() : ""),
                instructions
        );

        // 8. Transition transfer to COMPLETED
        transfer.setLedgerTransactionId(ledgerTx.getId());
        transfer.transitionTo(TransferStatus.COMPLETED);
        transfer = transferRepository.save(transfer);

        // 9. Notify and Audit
        notificationService.send(
                recipientUser.getId(),
                NotificationType.TRANSFER_RECEIVED,
                String.format("Received %s from %s (%s)",
                        MoneyUtils.formatInr(amount), senderUser.getDisplayName(), senderUser.getPaymentId()),
                transfer.getId().toString()
        );

        notificationService.send(
                senderUserId,
                NotificationType.TRANSFER_SENT,
                String.format("Sent %s to %s (%s)",
                        MoneyUtils.formatInr(amount), recipientUser.getDisplayName(), recipientUser.getPaymentId()),
                transfer.getId().toString()
        );

        auditService.record(
                senderUserId,
                AuditAction.TRANSFER_SENT,
                "TRANSFER",
                transfer.getId().toString(),
                String.format("Transfer of %s to account #%d", MoneyUtils.formatInr(amount), receiverAccount.getId())
        );

        evaluateAutoFreeze(senderUser, senderAccount);

        TransferResponse response = TransferResponse.from(
                transfer,
                senderUser.getPaymentId(),
                senderUser.getDisplayName(),
                recipientUser.getPaymentId(),
                recipientUser.getDisplayName()
        );

        realtimeMessagingService.publishToUser(senderUserId, "transfer", java.util.Map.of(
                "peerUserId", recipientUser.getId(),
                "transfer", response
        ));
        realtimeMessagingService.publishToUser(recipientUser.getId(), "transfer", java.util.Map.of(
                "peerUserId", senderUserId,
                "transfer", response
        ));

        return response;
    }

    private void assertUserBankOperational(Long userId) {
        Long primaryBankId = upiProfileRepository.findByUserId(userId)
                .map(UpiProfile::getBankId)
                .orElse(null);

        if (primaryBankId != null) {
            Bank bank = bankRepository.findById(primaryBankId).orElse(null);
            checkBankServerState(bank);
            return;
        }

        List<BankAccountRequest> approved = bankAccountRequestRepository
                .findByCustomerUserIdAndStatusOrderByCreatedAtDesc(userId, BankAccountRequestStatus.APPROVED);
        if (!approved.isEmpty()) {
            Bank bank = bankRepository.findById(approved.get(0).getBankId()).orElse(null);
            checkBankServerState(bank);
        }
    }

    private void checkBankServerState(Bank bank) {
        if (bank == null) return;
        if (bank.getStatus() == BankStatus.TERMINATED) {
            throw new GenPayException("BANK_TERMINATED",
                    "Your bank '" + bank.getBankName() + "' has been terminated by Super Admin.",
                    HttpStatus.FORBIDDEN);
        }
        if (bank.isServerPaused()) {
            throw new GenPayException("BANK_SERVER_PAUSED",
                    "Server Issues, please try again",
                    HttpStatus.SERVICE_UNAVAILABLE);
        }
    }

    private void evaluateAutoFreeze(User senderUser, Account senderAccount) {
        boolean enabled = Boolean.parseBoolean(getSettingValue("auto_freeze_enabled", "true"));
        if (!enabled) return;

        int maxTxns = getIntSetting("auto_freeze_max_txns", 5);
        int windowHours = getIntSetting("auto_freeze_window_hours", 24);
        int freezeDays = getIntSetting("auto_freeze_days", 3);

        Instant since = Instant.now().minus(windowHours, ChronoUnit.HOURS);
        long count = transferRepository.countCompletedOutgoingSince(senderAccount.getId(), since);
        if (count >= maxTxns) {
            Instant until = Instant.now().plus(freezeDays, ChronoUnit.DAYS);
            String reason = "Automatic " + freezeDays + "-day UPI freeze triggered after " + count +
                    " transactions within " + windowHours + "h";
            senderAccount.setStatus(AccountStatus.FROZEN);
            senderAccount.setFreezeType("AUTO_3_DAY");
            senderAccount.setFreezeReason(reason);
            senderAccount.setFrozenUntil(until);
            accountRepository.save(senderAccount);

            notificationService.send(
                    senderUser.getId(),
                    NotificationType.ACCOUNT_STATUS,
                    reason + ". UPI & transfers are paused for " + freezeDays + " days.",
                    senderAccount.getId().toString()
            );
            for (User admin : userRepository.findByRole(UserRole.ADMIN)) {
                notificationService.send(
                        admin.getId(),
                        NotificationType.ACCOUNT_STATUS,
                        "Auto-froze " + senderUser.getDisplayName() + " (" + senderUser.getEmail() + ") for " +
                                freezeDays + " days due to high transaction velocity (" + count + " txns).",
                        senderAccount.getId().toString()
                );
            }
        }
    }

    private String getSettingValue(String key, String defaultVal) {
        return platformSettingRepository.findById(key)
                .map(PlatformSetting::getSettingValue)
                .orElse(defaultVal);
    }

    private int getIntSetting(String key, int defaultVal) {
        try {
            return Integer.parseInt(getSettingValue(key, String.valueOf(defaultVal)));
        } catch (NumberFormatException e) {
            return defaultVal;
        }
    }

    @Transactional(readOnly = true)
    public Page<TransferResponse> getTransfers(Long userId,
                                               TransferStatus status,
                                               Instant from,
                                               Instant to,
                                               Pageable pageable) {
        Account account = accountRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User wallet not found"));

        return transferRepository.findAccountTransfersFiltered(account.getId(), status, from, to, pageable)
                .map(this::enrichTransferResponse);
    }

    @Transactional(readOnly = true)
    public TransferResponse getTransferById(Long userId, Long transferId) {
        Account account = accountRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User wallet not found"));

        Transfer transfer = transferRepository.findById(transferId)
                .orElseThrow(() -> new ResourceNotFoundException("Transfer not found: " + transferId));

        // Strict Ownership Enforcement: Must be sender or receiver
        if (!transfer.getSenderAccountId().equals(account.getId()) &&
            !transfer.getReceiverAccountId().equals(account.getId())) {
            throw new GenPayException("ACCESS_DENIED", "You do not have permission to view this transfer",
                    org.springframework.http.HttpStatus.FORBIDDEN);
        }

        return enrichTransferResponse(transfer);
    }

    private TransferResponse enrichTransferResponse(Transfer t) {
        Account senderAcc = accountRepository.findById(t.getSenderAccountId()).orElse(null);
        Account receiverAcc = accountRepository.findById(t.getReceiverAccountId()).orElse(null);

        String senderPaymentId = "unknown";
        String senderName = "Unknown";
        if (senderAcc != null && senderAcc.getUserId() != null) {
            User sender = userRepository.findById(senderAcc.getUserId()).orElse(null);
            if (sender != null) {
                senderPaymentId = sender.getPaymentId();
                senderName = sender.getDisplayName();
            }
        }

        String receiverPaymentId = "unknown";
        String receiverName = "Unknown";
        if (receiverAcc != null && receiverAcc.getUserId() != null) {
            User receiver = userRepository.findById(receiverAcc.getUserId()).orElse(null);
            if (receiver != null) {
                receiverPaymentId = receiver.getPaymentId();
                receiverName = receiver.getDisplayName();
            }
        }

        return TransferResponse.from(t, senderPaymentId, senderName, receiverPaymentId, receiverName);
    }
}

