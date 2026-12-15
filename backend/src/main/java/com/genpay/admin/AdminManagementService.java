package com.genpay.admin;

import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.account.AccountStatus;
import com.genpay.admin.dto.AdminCustomerResponse;
import com.genpay.admin.dto.AdminRegisteredBankResponse;
import com.genpay.admin.dto.AdminSettingsDto;
import com.genpay.bank.Bank;
import com.genpay.bank.BankAccountRequest;
import com.genpay.bank.BankAccountRequestRepository;
import com.genpay.bank.BankAccountRequestStatus;
import com.genpay.bank.BankRepository;
import com.genpay.bank.BankStatus;
import com.genpay.common.MoneyUtils;
import com.genpay.common.audit.AuditAction;
import com.genpay.common.audit.AuditService;
import com.genpay.common.exception.GenPayException;
import com.genpay.common.exception.ResourceNotFoundException;
import com.genpay.notification.NotificationService;
import com.genpay.notification.NotificationType;
import com.genpay.transfer.TransferRepository;
import com.genpay.upi.UpiProfile;
import com.genpay.upi.UpiProfileRepository;
import com.genpay.user.User;
import com.genpay.user.UserRepository;
import com.genpay.user.UserRole;
import com.genpay.user.UserStatus;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class AdminManagementService {

    private final BankRepository bankRepository;
    private final BankAccountRequestRepository bankAccountRequestRepository;
    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final UpiProfileRepository upiProfileRepository;
    private final TransferRepository transferRepository;
    private final PlatformSettingRepository settingRepository;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;

    public AdminManagementService(BankRepository bankRepository,
                                  BankAccountRequestRepository bankAccountRequestRepository,
                                  UserRepository userRepository,
                                  AccountRepository accountRepository,
                                  UpiProfileRepository upiProfileRepository,
                                  TransferRepository transferRepository,
                                  PlatformSettingRepository settingRepository,
                                  NotificationService notificationService,
                                  AuditService auditService,
                                  JdbcTemplate jdbcTemplate) {
        this.bankRepository = bankRepository;
        this.bankAccountRequestRepository = bankAccountRequestRepository;
        this.userRepository = userRepository;
        this.accountRepository = accountRepository;
        this.upiProfileRepository = upiProfileRepository;
        this.transferRepository = transferRepository;
        this.settingRepository = settingRepository;
        this.notificationService = notificationService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public List<AdminRegisteredBankResponse> listRegisteredBanks() {
        List<Bank> banks = bankRepository.findAllByOrderByCreatedAtDesc();
        List<AdminRegisteredBankResponse> result = new ArrayList<>();

        for (Bank bank : banks) {
            User manager = userRepository.findById(bank.getManagerUserId()).orElse(null);
            List<BankAccountRequest> approvedReqs = bankAccountRequestRepository
                    .findByBankIdAndStatusOrderByCreatedAtDesc(bank.getId(), BankAccountRequestStatus.APPROVED);

            List<Long> accountIds = approvedReqs.stream()
                    .map(BankAccountRequest::getLinkedAccountId)
                    .filter(Objects::nonNull)
                    .distinct()
                    .toList();

            long totalTxns = accountIds.isEmpty() ? 0L : transferRepository.countAllByAccountIds(accountIds);

            result.add(new AdminRegisteredBankResponse(
                    bank.getId(),
                    bank.getBankName(),
                    bank.getOrganizationEmail(),
                    bank.getAddress(),
                    bank.getLocationImageProof(),
                    bank.getBankLogo(),
                    manager != null ? manager.getDisplayName() : "Bank Manager",
                    manager != null ? manager.getEmail() : bank.getOrganizationEmail(),
                    bank.getStatus(),
                    bank.isServerPaused(),
                    approvedReqs.size(),
                    totalTxns,
                    bank.getReviewedAt(),
                    bank.getCreatedAt()
            ));
        }
        return result;
    }

    @Transactional
    public AdminRegisteredBankResponse setBankServerPaused(Long bankId, boolean paused, Long adminUserId) {
        Bank bank = bankRepository.findById(bankId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank not found: " + bankId));

        if (bank.getStatus() == BankStatus.TERMINATED) {
            throw new GenPayException("BANK_TERMINATED",
                    "Terminated bank cannot be paused or resumed", HttpStatus.BAD_REQUEST);
        }

        bank.setServerPaused(paused);
        bank = bankRepository.save(bank);

        auditService.record(adminUserId, AuditAction.BANK_UPDATED, "BANK", bank.getId().toString(),
                (paused ? "Paused server for bank: " : "Resumed server for bank: ") + bank.getBankName());

        notificationService.send(
                bank.getManagerUserId(),
                NotificationType.BANK_APPROVAL,
                paused
                        ? "Super Admin paused server operations for '" + bank.getBankName() + "'. Customer money transfers are temporarily halted."
                        : "Super Admin resumed server operations for '" + bank.getBankName() + "'. Transfers are now active.",
                bank.getId().toString()
        );

        return listRegisteredBanks().stream()
                .filter(b -> b.id().equals(bankId))
                .findFirst()
                .orElseThrow();
    }

    @Transactional
    public AdminRegisteredBankResponse unterminateBank(Long bankId, Long adminUserId) {
        Bank bank = bankRepository.findById(bankId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank not found: " + bankId));

        if (bank.getStatus() != BankStatus.TERMINATED) {
            throw new GenPayException("BANK_NOT_TERMINATED",
                    "Only terminated banks can be unterminated", HttpStatus.BAD_REQUEST);
        }

        bank.setStatus(BankStatus.APPROVED);
        bank.setServerPaused(false);
        bank.setRejectionReason(null);
        bank.setReviewedByAdminId(adminUserId);
        bank.setReviewedAt(Instant.now());
        bank = bankRepository.save(bank);

        auditService.record(adminUserId, AuditAction.BANK_APPROVED, "BANK", bank.getId().toString(),
                "Unterminated & restored bank: " + bank.getBankName());

        restoreBankCustomersOnUnterminate(bank, adminUserId);

        notificationService.send(
                bank.getManagerUserId(),
                NotificationType.BANK_APPROVAL,
                "Institution '" + bank.getBankName() + "' has been restored by Super Admin.",
                bank.getId().toString()
        );

        return listRegisteredBanks().stream()
                .filter(b -> b.id().equals(bankId))
                .findFirst()
                .orElseThrow();
    }

    @Transactional
    public void deleteBank(Long bankId, Long adminUserId) {
        Bank bank = bankRepository.findById(bankId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank not found: " + bankId));

        if (bank.getStatus() != BankStatus.TERMINATED) {
            throw new GenPayException("BANK_NOT_TERMINATED",
                    "Bank must be terminated before it can be deleted", HttpStatus.BAD_REQUEST);
        }

        String name = bank.getBankName();
        jdbcTemplate.update("DELETE FROM upi_profiles WHERE bank_id = ?", bankId);
        jdbcTemplate.update("DELETE FROM bank_account_requests WHERE bank_id = ?", bankId);
        bankRepository.delete(bank);

        auditService.record(adminUserId, AuditAction.BANK_REJECTED, "BANK", bankId.toString(),
                "Permanently deleted terminated bank: " + name);
    }

    @Transactional
    public AdminRegisteredBankResponse terminateBank(Long bankId, Long adminUserId, String reason) {
        Bank bank = bankRepository.findById(bankId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank not found: " + bankId));

        bank.setStatus(BankStatus.TERMINATED);
        bank.setServerPaused(true);
        if (reason != null && !reason.isBlank()) {
            bank.setRejectionReason(reason.trim());
        }
        bank.setReviewedByAdminId(adminUserId);
        bank.setReviewedAt(Instant.now());
        bank = bankRepository.save(bank);

        auditService.record(adminUserId, AuditAction.BANK_REJECTED, "BANK", bank.getId().toString(),
                "Terminated bank: " + bank.getBankName() + (reason != null ? " — " + reason : ""));

        terminateCustomersForBank(bank, adminUserId);

        notificationService.send(
                bank.getManagerUserId(),
                NotificationType.BANK_APPROVAL,
                "Institution '" + bank.getBankName() + "' has been terminated by Super Admin.",
                bank.getId().toString()
        );

        return listRegisteredBanks().stream()
                .filter(b -> b.id().equals(bankId))
                .findFirst()
                .orElseThrow();
    }

    private List<Long> findCustomerIdsForBank(Long bankId) {
        List<Long> ids = jdbcTemplate.queryForList(
                """
                SELECT DISTINCT user_id FROM upi_profiles WHERE bank_id = ?
                UNION
                SELECT DISTINCT customer_user_id FROM bank_account_requests WHERE bank_id = ? AND status = 'APPROVED'
                """,
                Long.class,
                bankId,
                bankId
        );
        return ids != null ? ids : Collections.emptyList();
    }

    private void terminateCustomersForBank(Bank bank, Long adminUserId) {
        String cascadeReason = "Parent institution '" + bank.getBankName() + "' terminated by Super Admin";
        for (Long customerUserId : findCustomerIdsForBank(bank.getId())) {
            userRepository.findById(customerUserId).ifPresent(user -> {
                if (user.getRole() != UserRole.CUSTOMER || user.getStatus() == UserStatus.TERMINATED) {
                    return;
                }
                user.setStatus(UserStatus.TERMINATED);
                userRepository.save(user);

                accountRepository.findByUserId(customerUserId).ifPresent(acc -> {
                    acc.setStatus(AccountStatus.CLOSED);
                    acc.setFreezeType("TERMINATED");
                    acc.setFreezeReason(cascadeReason);
                    accountRepository.save(acc);
                });

                upiProfileRepository.findByUserId(customerUserId).ifPresent(upi -> {
                    upi.setActive(false);
                    upiProfileRepository.save(upi);
                });

                auditService.record(adminUserId, AuditAction.ACCOUNT_CLOSED, "USER", customerUserId.toString(),
                        "Auto-terminated customer " + user.getEmail() + " due to bank termination: " + bank.getBankName());
                notificationService.send(
                        customerUserId,
                        NotificationType.ACCOUNT_STATUS,
                        "Your OrbitPay account has been terminated because '" + bank.getBankName() + "' was terminated by Super Admin.",
                        customerUserId.toString()
                );
            });
        }
    }

    private void restoreBankCustomersOnUnterminate(Bank bank, Long adminUserId) {
        String prefix = "Parent institution '" + bank.getBankName() + "' terminated";
        for (Long customerUserId : findCustomerIdsForBank(bank.getId())) {
            userRepository.findById(customerUserId).ifPresent(user -> {
                if (user.getRole() != UserRole.CUSTOMER || user.getStatus() != UserStatus.TERMINATED) {
                    return;
                }
                Account acc = accountRepository.findByUserId(customerUserId).orElse(null);
                if (acc == null || acc.getFreezeReason() == null || !acc.getFreezeReason().startsWith(prefix)) {
                    return;
                }
                user.setStatus(UserStatus.ACTIVE);
                userRepository.save(user);

                acc.setStatus(AccountStatus.ACTIVE);
                acc.setFreezeType(null);
                acc.setFreezeReason(null);
                acc.setFrozenUntil(null);
                accountRepository.save(acc);

                upiProfileRepository.findByUserId(customerUserId).ifPresent(upi -> {
                    upi.setActive(true);
                    upiProfileRepository.save(upi);
                });

                auditService.record(adminUserId, AuditAction.ACCOUNT_UNFROZEN, "USER", customerUserId.toString(),
                        "Auto-restored customer " + user.getEmail() + " on bank restoration: " + bank.getBankName());
            });
        }
    }

    @Transactional
    public List<AdminCustomerResponse> listCustomers() {
        List<User> customers = userRepository.findByRole(UserRole.CUSTOMER);
        Map<Long, Bank> banksById = new HashMap<>();
        for (Bank b : bankRepository.findAll()) {
            banksById.put(b.getId(), b);
        }

        List<AdminCustomerResponse> list = new ArrayList<>();
        for (User u : customers) {
            Account account = accountRepository.findByUserId(u.getId()).orElse(null);
            UpiProfile upi = upiProfileRepository.findByUserId(u.getId()).orElse(null);
            List<BankAccountRequest> approved = bankAccountRequestRepository
                    .findByCustomerUserIdAndStatusOrderByCreatedAtDesc(u.getId(), BankAccountRequestStatus.APPROVED);

            Long bankId = upi != null ? upi.getBankId()
                    : (!approved.isEmpty() ? approved.get(0).getBankId() : null);
            Bank linkedBank = bankId != null ? banksById.get(bankId) : null;
            String bankName = linkedBank != null ? linkedBank.getBankName() : "Unlinked";
            String accountNumber = !approved.isEmpty() ? approved.get(0).getAccountNumber() : null;
            long txCount = account != null ? transferRepository.countAllBySingleAccountId(account.getId()) : 0L;

            if (linkedBank != null && linkedBank.getStatus() == BankStatus.TERMINATED
                    && u.getStatus() != UserStatus.TERMINATED) {
                u.setStatus(UserStatus.TERMINATED);
                userRepository.save(u);
                if (account != null) {
                    account.setStatus(AccountStatus.CLOSED);
                    account.setFreezeType("TERMINATED");
                    account.setFreezeReason("Parent institution '" + bankName + "' terminated by Super Admin");
                    accountRepository.save(account);
                }
                if (upi != null && upi.isActive()) {
                    upi.setActive(false);
                    upiProfileRepository.save(upi);
                }
            }

            list.add(new AdminCustomerResponse(
                    u.getId(),
                    u.getDisplayName(),
                    u.getEmail(),
                    u.getPaymentId(),
                    upi != null ? upi.getPhoneNumber() : u.getPhoneNumber(),
                    u.getStatus(),
                    account != null ? account.getId() : null,
                    accountNumber,
                    account != null ? account.getStatus() : null,
                    account != null ? MoneyUtils.formatInr(account.getBalanceMinor()) : "₹0.00",
                    bankId,
                    bankName,
                    upi != null ? upi.getUpiId() : null,
                    account != null ? account.getFreezeType() : null,
                    account != null ? account.getFreezeReason() : null,
                    account != null ? account.getFrozenUntil() : null,
                    txCount,
                    u.getCreatedAt()
            ));
        }

        list.sort(Comparator.comparing(AdminCustomerResponse::createdAt).reversed());
        return list;
    }

    @Transactional
    public AdminCustomerResponse freezeOrUnfreezeCustomer(Long customerUserId,
                                                          boolean freeze,
                                                          String reason,
                                                          Integer days,
                                                          Long adminUserId) {
        User user = userRepository.findById(customerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found: " + customerUserId));
        Account account = accountRepository.findByUserId(customerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer account not found"));

        if (freeze) {
            if (account.isClosed()) {
                throw new GenPayException("ACCOUNT_CLOSED", "Cannot freeze a terminated/closed account", HttpStatus.BAD_REQUEST);
            }
            account.setStatus(AccountStatus.FROZEN);
            account.setFreezeType("MANUAL");
            account.setFreezeReason(reason != null && !reason.isBlank()
                    ? reason.trim()
                    : "Manual freeze by Super Admin");
            if (days != null && days > 0) {
                account.setFrozenUntil(Instant.now().plus(days, ChronoUnit.DAYS));
            } else {
                account.setFrozenUntil(null);
            }
            accountRepository.save(account);

            auditService.record(adminUserId, AuditAction.ACCOUNT_FROZEN, "ACCOUNT", account.getId().toString(),
                    "Manual freeze for " + user.getEmail() + ": " + account.getFreezeReason());
            notificationService.send(
                    user.getId(),
                    NotificationType.ACCOUNT_STATUS,
                    "Your account & UPI have been frozen by Super Admin: " + account.getFreezeReason(),
                    account.getId().toString()
            );
        } else {
            if (account.isClosed()) {
                throw new GenPayException("ACCOUNT_CLOSED", "Cannot unfreeze a terminated account", HttpStatus.BAD_REQUEST);
            }
            account.setStatus(AccountStatus.ACTIVE);
            account.setFreezeType(null);
            account.setFreezeReason(null);
            account.setFrozenUntil(null);
            accountRepository.save(account);

            auditService.record(adminUserId, AuditAction.ACCOUNT_UNFROZEN, "ACCOUNT", account.getId().toString(),
                    "Unfroze account for " + user.getEmail());
            notificationService.send(
                    user.getId(),
                    NotificationType.ACCOUNT_STATUS,
                    "Your OrbitPay account & UPI have been unfrozen and restored to active status.",
                    account.getId().toString()
            );
        }

        return listCustomers().stream()
                .filter(c -> c.userId().equals(customerUserId))
                .findFirst()
                .orElseThrow();
    }

    @Transactional
    public AdminCustomerResponse unterminateCustomer(Long customerUserId, Long adminUserId) {
        User user = userRepository.findById(customerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found: " + customerUserId));

        if (user.getStatus() != UserStatus.TERMINATED) {
            throw new GenPayException("CUSTOMER_NOT_TERMINATED",
                    "Only terminated customer accounts can be unterminated", HttpStatus.BAD_REQUEST);
        }

        user.setStatus(UserStatus.ACTIVE);
        userRepository.save(user);

        accountRepository.findByUserId(customerUserId).ifPresent(acc -> {
            acc.setStatus(AccountStatus.ACTIVE);
            acc.setFreezeType(null);
            acc.setFreezeReason(null);
            acc.setFrozenUntil(null);
            accountRepository.save(acc);
        });

        upiProfileRepository.findByUserId(customerUserId).ifPresent(upi -> {
            upi.setActive(true);
            upiProfileRepository.save(upi);
        });

        auditService.record(adminUserId, AuditAction.ACCOUNT_UNFROZEN, "USER", customerUserId.toString(),
                "Unterminated & restored customer " + user.getEmail());
        notificationService.send(
                customerUserId,
                NotificationType.ACCOUNT_STATUS,
                "Your OrbitPay account has been restored by Super Admin.",
                customerUserId.toString()
        );

        return listCustomers().stream()
                .filter(c -> c.userId().equals(customerUserId))
                .findFirst()
                .orElseThrow();
    }

    @Transactional
    public void deleteCustomer(Long customerUserId, Long adminUserId) {
        User user = userRepository.findById(customerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found: " + customerUserId));

        if (user.getRole() != UserRole.CUSTOMER) {
            throw new GenPayException("INVALID_TARGET", "Only Customer accounts can be deleted here", HttpStatus.BAD_REQUEST);
        }
        if (user.getStatus() != UserStatus.TERMINATED) {
            throw new GenPayException("CUSTOMER_NOT_TERMINATED",
                    "Customer account must be terminated before it can be deleted", HttpStatus.BAD_REQUEST);
        }

        String email = user.getEmail();
        jdbcTemplate.update("DELETE FROM upi_chat_messages WHERE sender_user_id = ? OR recipient_user_id = ?",
                customerUserId, customerUserId);
        jdbcTemplate.update("DELETE FROM upi_profiles WHERE user_id = ?", customerUserId);
        jdbcTemplate.update("DELETE FROM bank_account_requests WHERE customer_user_id = ?", customerUserId);
        jdbcTemplate.update("DELETE FROM notifications WHERE user_id = ?", customerUserId);
        jdbcTemplate.update("DELETE FROM idempotency_records WHERE user_id = ?", customerUserId);
        jdbcTemplate.update("UPDATE audit_log SET actor_user_id = NULL WHERE actor_user_id = ?", customerUserId);

        accountRepository.findByUserId(customerUserId).ifPresent(acc -> {
            Long accId = acc.getId();
            jdbcTemplate.update("DELETE FROM money_requests WHERE requester_account_id = ? OR payer_account_id = ?",
                    accId, accId);
            jdbcTemplate.update("DELETE FROM transfers WHERE sender_account_id = ? OR receiver_account_id = ?",
                    accId, accId);
            jdbcTemplate.update("DELETE FROM ledger_entries WHERE account_id = ?", accId);
            jdbcTemplate.update("DELETE FROM accounts WHERE id = ?", accId);
        });

        jdbcTemplate.update("DELETE FROM users WHERE id = ?", customerUserId);

        auditService.record(adminUserId, AuditAction.ACCOUNT_CLOSED, "USER", customerUserId.toString(),
                "Permanently deleted terminated customer " + email);
    }

    @Transactional
    public AdminCustomerResponse terminateCustomer(Long customerUserId, Long adminUserId, String reason) {
        User user = userRepository.findById(customerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found: " + customerUserId));

        if (user.getRole() != UserRole.CUSTOMER) {
            throw new GenPayException("INVALID_TARGET", "Only Customer accounts can be terminated here", HttpStatus.BAD_REQUEST);
        }

        user.setStatus(UserStatus.TERMINATED);
        userRepository.save(user);

        accountRepository.findByUserId(customerUserId).ifPresent(acc -> {
            acc.setStatus(AccountStatus.CLOSED);
            acc.setFreezeType("TERMINATED");
            acc.setFreezeReason(reason != null && !reason.isBlank() ? reason.trim() : "Terminated by Super Admin");
            accountRepository.save(acc);
        });

        upiProfileRepository.findByUserId(customerUserId).ifPresent(upi -> {
            upi.setActive(false);
            upiProfileRepository.save(upi);
        });

        auditService.record(adminUserId, AuditAction.ACCOUNT_CLOSED, "USER", customerUserId.toString(),
                "Terminated customer " + user.getEmail());
        notificationService.send(
                customerUserId,
                NotificationType.ACCOUNT_STATUS,
                "Your OrbitPay user account has been terminated by Super Admin.",
                customerUserId.toString()
        );

        return listCustomers().stream()
                .filter(c -> c.userId().equals(customerUserId))
                .findFirst()
                .orElseThrow();
    }

    @Transactional(readOnly = true)
    public AdminSettingsDto getSettings() {
        boolean enabled = Boolean.parseBoolean(getSetting("auto_freeze_enabled", "true"));
        int maxTxns = getIntSetting("auto_freeze_max_txns", 5);
        int windowHours = getIntSetting("auto_freeze_window_hours", 24);
        int days = getIntSetting("auto_freeze_days", 3);
        return new AdminSettingsDto(enabled, maxTxns, windowHours, days);
    }

    @Transactional
    public AdminSettingsDto updateSettings(AdminSettingsDto dto, Long adminUserId) {
        int maxTxns = Math.max(2, Math.min(100, dto.autoFreezeMaxTxns()));
        int windowHours = Math.max(1, Math.min(168, dto.autoFreezeWindowHours()));
        int days = Math.max(1, Math.min(30, dto.autoFreezeDays()));

        saveSetting("auto_freeze_enabled", String.valueOf(dto.autoFreezeEnabled()));
        saveSetting("auto_freeze_max_txns", String.valueOf(maxTxns));
        saveSetting("auto_freeze_window_hours", String.valueOf(windowHours));
        saveSetting("auto_freeze_days", String.valueOf(days));

        auditService.record(adminUserId, AuditAction.BANK_UPDATED, "PLATFORM_SETTINGS", "AUTO_FREEZE",
                "Updated auto-freeze settings: enabled=" + dto.autoFreezeEnabled() +
                        ", maxTxns=" + maxTxns + ", windowHours=" + windowHours + ", days=" + days);

        return new AdminSettingsDto(dto.autoFreezeEnabled(), maxTxns, windowHours, days);
    }

    private String getSetting(String key, String def) {
        return settingRepository.findById(key).map(PlatformSetting::getSettingValue).orElse(def);
    }

    private int getIntSetting(String key, int def) {
        try {
            return Integer.parseInt(getSetting(key, String.valueOf(def)));
        } catch (NumberFormatException e) {
            return def;
        }
    }

    private void saveSetting(String key, String value) {
        settingRepository.save(new PlatformSetting(key, value));
    }
}
