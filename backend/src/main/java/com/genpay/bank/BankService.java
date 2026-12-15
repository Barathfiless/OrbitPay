package com.genpay.bank;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.account.AccountStatus;
import com.genpay.account.AccountType;
import com.genpay.bank.dto.*;
import com.genpay.common.audit.AuditAction;
import com.genpay.common.audit.AuditService;
import com.genpay.common.exception.GenPayException;
import com.genpay.common.exception.ResourceNotFoundException;
import com.genpay.ledger.EntryDirection;
import com.genpay.ledger.LedgerService;
import com.genpay.ledger.LedgerTransactionType;
import com.genpay.ledger.dto.LedgerEntryInstruction;
import com.genpay.notification.NotificationService;
import com.genpay.notification.NotificationType;
import com.genpay.user.User;
import com.genpay.user.UserRepository;
import com.genpay.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class BankService {

    private static final long OPENING_WELCOME_DEPOSIT_MINOR = 1000000L; // ₹10,000.00

    private final BankRepository bankRepository;
    private final BankAccountRequestRepository requestRepository;
    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final LedgerService ledgerService;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;
    private final PasswordEncoder passwordEncoder;
    private final VirtualCardRepository virtualCardRepository;
    private final JdbcTemplate jdbcTemplate;
    private final SecureRandom secureRandom = new SecureRandom();

    public BankService(BankRepository bankRepository,
                       BankAccountRequestRepository requestRepository,
                       UserRepository userRepository,
                       AccountRepository accountRepository,
                       LedgerService ledgerService,
                       NotificationService notificationService,
                       AuditService auditService,
                       ObjectMapper objectMapper,
                       PasswordEncoder passwordEncoder,
                       VirtualCardRepository virtualCardRepository,
                       JdbcTemplate jdbcTemplate) {
        this.bankRepository = bankRepository;
        this.requestRepository = requestRepository;
        this.userRepository = userRepository;
        this.accountRepository = accountRepository;
        this.ledgerService = ledgerService;
        this.notificationService = notificationService;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
        this.passwordEncoder = passwordEncoder;
        this.virtualCardRepository = virtualCardRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    // ─── Step 1: Bank Management submits/resubmits onboarding application ────

    @Transactional(readOnly = true)
    public Optional<BankResponse> getMyBank(Long managerUserId) {
        return bankRepository.findByManagerUserId(managerUserId).map(this::toBankResponse);
    }

    @Transactional
    public BankResponse registerOrResubmitBank(Long managerUserId, RegisterBankRequest req) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId).orElse(null);

        if (bank != null) {
            if (bank.getStatus() == BankStatus.APPROVED) {
                throw new GenPayException("BANK_ALREADY_APPROVED",
                        "Your bank is already approved by Super Admin", HttpStatus.CONFLICT);
            }
            if (bank.getStatus() == BankStatus.PENDING_APPROVAL) {
                throw new GenPayException("BANK_PENDING_APPROVAL",
                        "Your bank application is already pending Super Admin approval", HttpStatus.CONFLICT);
            }
            // Allow resubmission if REJECTED
            bank.setBankName(req.bankName().trim());
            bank.setOrganizationEmail(req.organizationEmail().trim().toLowerCase());
            bank.setAddress(req.address().trim());
            bank.setLocationImageProof(req.locationImageProof());
            bank.setBankLogo(req.bankLogo());
            bank.setStatus(BankStatus.PENDING_APPROVAL);
            bank.setRejectionReason(null);
            bank.setReviewedAt(null);
            bank.setReviewedByAdminId(null);
        } else {
            bank = new Bank(
                    managerUserId,
                    req.bankName().trim(),
                    req.organizationEmail().trim().toLowerCase(),
                    req.address().trim(),
                    req.locationImageProof()
            );
            bank.setBankLogo(req.bankLogo());
        }

        bank = bankRepository.save(bank);
        auditService.record(managerUserId, AuditAction.BANK_SUBMITTED, "BANK", bank.getId().toString(),
                "Submitted bank onboarding for: " + bank.getBankName());

        notifyAdmins(
                NotificationType.BANK_SUBMISSION,
                "New bank application from '" + bank.getBankName() + "' (" + bank.getOrganizationEmail() + ") awaiting Super Admin approval.",
                bank.getId().toString()
        );
        notificationService.send(
                managerUserId,
                NotificationType.BANK_SUBMISSION,
                "Bank application for '" + bank.getBankName() + "' submitted and awaiting Super Admin validation.",
                bank.getId().toString()
        );

        return toBankResponse(bank);
    }

    @Transactional
    public BankResponse updateBankSettings(Long managerUserId, RegisterBankRequest req) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No bank registered for this manager"));

        bank.setBankName(req.bankName().trim());
        bank.setOrganizationEmail(req.organizationEmail().trim().toLowerCase());
        bank.setAddress(req.address().trim());
        bank.setLocationImageProof(req.locationImageProof());
        if (req.bankLogo() != null) {
            bank.setBankLogo(req.bankLogo().isBlank() ? null : req.bankLogo());
        }

        bank = bankRepository.save(bank);
        auditService.record(managerUserId, AuditAction.BANK_UPDATED, "BANK", bank.getId().toString(),
                "Updated bank profile & location proof for: " + bank.getBankName());

        notificationService.send(
                managerUserId,
                NotificationType.BANK_SUBMISSION,
                "Updated institution profile & location proof for '" + bank.getBankName() + "'.",
                bank.getId().toString()
        );
        notifyAdmins(
                NotificationType.BANK_SUBMISSION,
                "Institution '" + bank.getBankName() + "' updated its branch details and location proof.",
                bank.getId().toString()
        );

        return toBankResponse(bank);
    }

    // ─── Step 2: Super Admin lists & validates/approves Bank applications ────

    @Transactional(readOnly = true)
    public List<BankResponse> listBanksForAdmin(BankStatus status) {
        List<Bank> banks = (status != null)
                ? bankRepository.findByStatusOrderByCreatedAtDesc(status)
                : bankRepository.findAllByOrderByCreatedAtDesc();
        return banks.stream().map(this::toBankResponse).toList();
    }

    @Transactional
    public BankResponse reviewBankApplication(Long bankId, Long adminUserId, ReviewDecisionRequest decision) {
        Bank bank = bankRepository.findById(bankId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank not found: " + bankId));

        if (!decision.approved() && (decision.rejectionReason() == null || decision.rejectionReason().isBlank())) {
            throw new GenPayException("REJECTION_REASON_REQUIRED",
                    "Please provide a reason when rejecting a bank application", HttpStatus.BAD_REQUEST);
        }

        bank.setStatus(decision.approved() ? BankStatus.APPROVED : BankStatus.REJECTED);
        bank.setRejectionReason(decision.approved() ? null : decision.rejectionReason().trim());
        bank.setReviewedByAdminId(adminUserId);
        bank.setReviewedAt(Instant.now());
        bank = bankRepository.save(bank);

        auditService.record(
                adminUserId,
                decision.approved() ? AuditAction.BANK_APPROVED : AuditAction.BANK_REJECTED,
                "BANK",
                bank.getId().toString(),
                decision.approved()
                        ? "Approved bank: " + bank.getBankName()
                        : "Rejected bank: " + bank.getBankName() + " — " + bank.getRejectionReason()
        );

        notificationService.send(
                bank.getManagerUserId(),
                NotificationType.BANK_APPROVAL,
                decision.approved()
                        ? "Congratulations! Your bank '" + bank.getBankName() + "' has been approved by Super Admin."
                        : "Your bank '" + bank.getBankName() + "' was rejected: " + bank.getRejectionReason(),
                bank.getId().toString()
        );
        notificationService.send(
                adminUserId,
                NotificationType.BANK_APPROVAL,
                "You " + (decision.approved() ? "approved" : "rejected") + " bank application '" + bank.getBankName() + "'.",
                bank.getId().toString()
        );

        return toBankResponse(bank);
    }

    // ─── Step 3: Approved Bank Management sets Customer Account Form ─────────

    @Transactional
    public BankResponse updateCustomerFormSchema(Long managerUserId, UpdateFormSchemaRequest req) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No bank registration found for this manager"));

        if (bank.getStatus() != BankStatus.APPROVED) {
            throw new GenPayException("BANK_NOT_APPROVED",
                    "Only Super Admin approved banks can configure the customer account creation form",
                    HttpStatus.FORBIDDEN);
        }

        List<BankFormField> sanitized = req.fields().stream()
                .filter(f -> f.label() != null && !f.label().isBlank())
                .map(f -> {
                    String key = (f.name() != null && !f.name().isBlank())
                            ? f.name().trim()
                            : f.label().trim().toLowerCase().replaceAll("[^a-z0-9]+", "_");
                    String type = (f.type() != null && !f.type().isBlank()) ? f.type().trim().toLowerCase() : "text";
                    return new BankFormField(key, f.label().trim(), type, f.required(), f.placeholder(), f.options());
                })
                .toList();

        if (sanitized.isEmpty()) {
            throw new GenPayException("INVALID_FORM_SCHEMA", "At least one valid field is required", HttpStatus.BAD_REQUEST);
        }

        try {
            bank.setFormSchemaJson(objectMapper.writeValueAsString(sanitized));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize form schema", e);
        }

        bank = bankRepository.save(bank);
        auditService.record(managerUserId, AuditAction.BANK_FORM_UPDATED, "BANK", bank.getId().toString(),
                "Updated customer account form with " + sanitized.size() + " fields");

        notificationService.send(
                managerUserId,
                NotificationType.BANK_SUBMISSION,
                "Customer onboarding form schema (" + sanitized.size() + " fields) published for '" + bank.getBankName() + "'.",
                bank.getId().toString()
        );

        return toBankResponse(bank);
    }

    // ─── Step 4: Customer lists approved banks & submits account request ─────

    @Transactional(readOnly = true)
    public List<BankResponse> listApprovedBanksForCustomers() {
        return bankRepository.findByStatusOrderByCreatedAtDesc(BankStatus.APPROVED)
                .stream()
                .map(this::toBankResponse)
                .toList();
    }

    @Transactional
    public BankAccountRequestResponse applyForBankAccount(Long bankId, Long customerUserId, ApplyBankAccountRequest req) {
        Bank bank = bankRepository.findById(bankId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank not found: " + bankId));

        if (bank.getStatus() != BankStatus.APPROVED) {
            throw new GenPayException("BANK_NOT_APPROVED",
                    "You can only apply to a Super Admin approved bank", HttpStatus.BAD_REQUEST);
        }

        List<BankFormField> schema = parseFormSchema(bank.getFormSchemaJson());
        if (schema.isEmpty()) {
            throw new GenPayException("BANK_FORM_NOT_READY",
                    "This bank has not published its customer account creation form yet", HttpStatus.BAD_REQUEST);
        }

        boolean alreadyExists = requestRepository.existsByBankIdAndCustomerUserIdAndStatusIn(
                bankId, customerUserId, List.of(BankAccountRequestStatus.PENDING, BankAccountRequestStatus.APPROVED));
        if (alreadyExists) {
            throw new GenPayException("DUPLICATE_ACCOUNT_REQUEST",
                    "You already have a pending or approved account request with " + bank.getBankName(),
                    HttpStatus.CONFLICT);
        }

        // Validate required fields from bank's configured schema
        for (BankFormField field : schema) {
            if (field.required()) {
                String val = req.formData().get(field.name());
                if (val == null || val.isBlank()) {
                    throw new GenPayException("MISSING_REQUIRED_FIELD",
                            "Field '" + field.label() + "' is required", HttpStatus.BAD_REQUEST);
                }
            }
        }

        String formDataJson;
        try {
            formDataJson = objectMapper.writeValueAsString(req.formData());
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize form data", e);
        }

        BankAccountRequest accountRequest = new BankAccountRequest(bankId, customerUserId, formDataJson);
        accountRequest = requestRepository.save(accountRequest);

        auditService.record(customerUserId, AuditAction.BANK_ACCOUNT_REQUESTED, "BANK_ACCOUNT_REQUEST",
                accountRequest.getId().toString(),
                "Applied for account at bank: " + bank.getBankName());

        String customerLabel = userRepository.findById(customerUserId)
                .map(u -> u.getDisplayName() + " (" + u.getEmail() + ")")
                .orElse("Customer #" + customerUserId);
        notificationService.send(
                bank.getManagerUserId(),
                NotificationType.BANK_ACCOUNT_REQUEST,
                "New customer account request from " + customerLabel + " for '" + bank.getBankName() + "'.",
                accountRequest.getId().toString()
        );
        notificationService.send(
                customerUserId,
                NotificationType.BANK_ACCOUNT_REQUEST,
                "Account onboarding request submitted to '" + bank.getBankName() + "' for branch review.",
                accountRequest.getId().toString()
        );

        return toRequestResponse(accountRequest);
    }

    @Transactional(readOnly = true)
    public List<BankAccountRequestResponse> listCustomerRequests(Long customerUserId) {
        return requestRepository.findByCustomerUserIdOrderByCreatedAtDesc(customerUserId)
                .stream()
                .map(this::toRequestResponse)
                .toList();
    }

    // ─── Step 5 & 6: Bank Management validates & approves customer request ───

    @Transactional(readOnly = true)
    public List<BankAccountRequestResponse> listRequestsForBankManager(Long managerUserId, BankAccountRequestStatus status) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No bank registered for this manager"));

        List<BankAccountRequest> list = (status != null)
                ? requestRepository.findByBankIdAndStatusOrderByCreatedAtDesc(bank.getId(), status)
                : requestRepository.findByBankIdOrderByCreatedAtDesc(bank.getId());

        return list.stream().map(this::toRequestResponse).toList();
    }

    @Transactional
    public BankAccountRequestResponse reviewCustomerAccountRequest(Long requestId,
                                                                   Long managerUserId,
                                                                   ReviewDecisionRequest decision) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No bank registered for this manager"));

        if (bank.getStatus() != BankStatus.APPROVED) {
            throw new GenPayException("BANK_NOT_APPROVED",
                    "Your bank must be approved by Super Admin before reviewing customer requests",
                    HttpStatus.FORBIDDEN);
        }

        BankAccountRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Account request not found: " + requestId));

        if (!req.getBankId().equals(bank.getId())) {
            throw new GenPayException("ACCESS_DENIED",
                    "This account request belongs to another bank", HttpStatus.FORBIDDEN);
        }

        if (req.getStatus() != BankAccountRequestStatus.PENDING) {
            throw new GenPayException("ALREADY_REVIEWED",
                    "This account request has already been reviewed", HttpStatus.CONFLICT);
        }

        if (!decision.approved() && (decision.rejectionReason() == null || decision.rejectionReason().isBlank())) {
            throw new GenPayException("REJECTION_REASON_REQUIRED",
                    "Please provide a rejection reason", HttpStatus.BAD_REQUEST);
        }

        req.setReviewedByUserId(managerUserId);
        req.setReviewedAt(Instant.now());

        if (decision.approved()) {
            final Long customerUserId = req.getCustomerUserId();
            // Ensure customer has an ACTIVE transactional wallet account
            Account account = accountRepository.findByUserId(customerUserId)
                    .orElseGet(() -> accountRepository.save(new Account(customerUserId, AccountType.USER_WALLET, "INR")));

            if (account.getStatus() != AccountStatus.ACTIVE) {
                account.setStatus(AccountStatus.ACTIVE);
                account = accountRepository.save(account);
            }

            // Credit initial welcome balance via double-entry ledger if wallet balance is zero
            if (account.getBalanceMinor() == 0L) {
                Account fundingPool = accountRepository.findById(1L)
                        .orElseThrow(() -> new IllegalStateException("System funding account not initialized"));
                ledgerService.post(
                        LedgerTransactionType.FUNDING,
                        "BANK_ACCOUNT_OPENING",
                        req.getId().toString(),
                        "Opening deposit from " + bank.getBankName(),
                        List.of(
                                new LedgerEntryInstruction(fundingPool, EntryDirection.DEBIT, OPENING_WELCOME_DEPOSIT_MINOR),
                                new LedgerEntryInstruction(account, EntryDirection.CREDIT, OPENING_WELCOME_DEPOSIT_MINOR)
                        )
                );
            }

            String accountNumber = String.format("GP%02d%06d", bank.getId() % 100, req.getId());
            req.setStatus(BankAccountRequestStatus.APPROVED);
            req.setAccountNumber(accountNumber);
            req.setLinkedAccountId(account.getId());
            req.setRejectionReason(null);

            auditService.record(managerUserId, AuditAction.BANK_ACCOUNT_APPROVED, "BANK_ACCOUNT_REQUEST",
                    req.getId().toString(),
                    "Approved customer account " + accountNumber + " at " + bank.getBankName());

            notificationService.send(
                    req.getCustomerUserId(),
                    NotificationType.BANK_ACCOUNT_APPROVAL,
                    "Your bank account (" + accountNumber + ") with " + bank.getBankName() + " has been approved! You can now transact.",
                    req.getId().toString()
            );
        } else {
            req.setStatus(BankAccountRequestStatus.REJECTED);
            req.setRejectionReason(decision.rejectionReason().trim());

            auditService.record(managerUserId, AuditAction.BANK_ACCOUNT_REJECTED, "BANK_ACCOUNT_REQUEST",
                    req.getId().toString(),
                    "Rejected customer account request: " + req.getRejectionReason());

            notificationService.send(
                    req.getCustomerUserId(),
                    NotificationType.BANK_ACCOUNT_APPROVAL,
                    "Your account request with " + bank.getBankName() + " was rejected: " + req.getRejectionReason(),
                    req.getId().toString()
            );
        }

        req = requestRepository.save(req);
        return toRequestResponse(req);
    }

    @Transactional
    public BankAccountRequestResponse createCustomerAccountDirectly(Long managerUserId, CreateCustomerAccountRequest req) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No bank registered for this manager"));

        if (bank.getStatus() != BankStatus.APPROVED) {
            throw new GenPayException("BANK_NOT_APPROVED",
                    "Your bank must be approved by Super Admin before creating customer accounts",
                    HttpStatus.FORBIDDEN);
        }

        String email = req.customerEmail().trim().toLowerCase();
        User customer = userRepository.findByEmail(email).orElse(null);

        if (customer == null) {
            String base = email.split("@")[0].replaceAll("[^a-zA-Z0-9._]", "").toLowerCase();
            String paymentId = base + "@orbitpay";
            if (userRepository.existsByPaymentId(paymentId)) {
                paymentId = base + (int) (Math.random() * 900 + 100) + "@orbitpay";
            }
            customer = new User(
                    email,
                    passwordEncoder.encode("Admin@12345"),
                    req.customerName().trim(),
                    paymentId,
                    UserRole.CUSTOMER
            );
            customer.setPinHash(passwordEncoder.encode("1234"));
            if (req.customerPhone() != null && !req.customerPhone().isBlank()) {
                customer.setPhoneNumber(req.customerPhone().replaceAll("[^0-9]", ""));
            }
            customer = userRepository.save(customer);
        } else if (req.customerPhone() != null && !req.customerPhone().isBlank()
                && (customer.getPhoneNumber() == null || customer.getPhoneNumber().isBlank())) {
            customer.setPhoneNumber(req.customerPhone().replaceAll("[^0-9]", ""));
            customer = userRepository.save(customer);
        }

        boolean alreadyExists = requestRepository.existsByBankIdAndCustomerUserIdAndStatusIn(
                bank.getId(), customer.getId(), List.of(BankAccountRequestStatus.PENDING, BankAccountRequestStatus.APPROVED));
        if (alreadyExists) {
            throw new GenPayException("DUPLICATE_ACCOUNT_REQUEST",
                    "Customer already has an active or pending account at " + bank.getBankName(),
                    HttpStatus.CONFLICT);
        }

        final Long customerId = customer.getId();
        Account account = accountRepository.findByUserId(customerId)
                .orElseGet(() -> accountRepository.save(new Account(customerId, AccountType.USER_WALLET, "INR")));
        if (account.getStatus() != AccountStatus.ACTIVE) {
            account.setStatus(AccountStatus.ACTIVE);
            account = accountRepository.save(account);
        }

        long depositMinor = (req.initialDepositMinor() != null && req.initialDepositMinor() > 0)
                ? req.initialDepositMinor()
                : OPENING_WELCOME_DEPOSIT_MINOR;

        if (account.getBalanceMinor() == 0L || (req.initialDepositMinor() != null && req.initialDepositMinor() > 0)) {
            Account fundingPool = accountRepository.findById(1L)
                    .orElseThrow(() -> new IllegalStateException("System funding account not initialized"));
            ledgerService.post(
                    LedgerTransactionType.FUNDING,
                    "BANK_DIRECT_OPENING",
                    customerId.toString(),
                    "Branch opening deposit at " + bank.getBankName(),
                    List.of(
                            new LedgerEntryInstruction(fundingPool, EntryDirection.DEBIT, depositMinor),
                            new LedgerEntryInstruction(account, EntryDirection.CREDIT, depositMinor)
                    )
            );
        }

        Map<String, String> payload = req.formData() != null
                ? new java.util.LinkedHashMap<>(req.formData())
                : new java.util.LinkedHashMap<>(Map.of("full_name", req.customerName().trim()));
        if (req.customerPhone() != null && !req.customerPhone().isBlank()) {
            payload.putIfAbsent("mobile_number", req.customerPhone().trim());
        } else if (customer.getPhoneNumber() != null && !customer.getPhoneNumber().isBlank()) {
            payload.putIfAbsent("mobile_number", customer.getPhoneNumber());
        }
        String formDataJson;
        try {
            formDataJson = objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize form data", e);
        }

        BankAccountRequest savedReq = new BankAccountRequest(bank.getId(), customerId, formDataJson);
        savedReq = requestRepository.save(savedReq);

        String accountNumber = String.format("OP%02d%06d", bank.getId() % 100, savedReq.getId());
        savedReq.setStatus(BankAccountRequestStatus.APPROVED);
        savedReq.setAccountNumber(accountNumber);
        savedReq.setLinkedAccountId(account.getId());
        savedReq.setReviewedByUserId(managerUserId);
        savedReq.setReviewedAt(Instant.now());
        savedReq = requestRepository.save(savedReq);

        auditService.record(managerUserId, AuditAction.BANK_ACCOUNT_APPROVED, "BANK_ACCOUNT_REQUEST",
                savedReq.getId().toString(),
                "Directly created customer account " + accountNumber + " for " + email);

        notificationService.send(
                customerId,
                NotificationType.BANK_ACCOUNT_APPROVAL,
                "Your OrbitPay bank account (" + accountNumber + ") with " + bank.getBankName() + " has been created.",
                savedReq.getId().toString()
        );
        notificationService.send(
                managerUserId,
                NotificationType.BANK_ACCOUNT_APPROVAL,
                "Created verified customer account " + accountNumber + " for " + email + ".",
                savedReq.getId().toString()
        );

        return toRequestResponse(savedReq);
    }

    @Transactional
    public void deleteCustomerAccount(Long managerUserId, Long requestId) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No bank registered for this manager"));
        BankAccountRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer account not found: " + requestId));

        if (!req.getBankId().equals(bank.getId())) {
            throw new GenPayException("FORBIDDEN", "This account belongs to another institution", HttpStatus.FORBIDDEN);
        }

        String accNo = req.getAccountNumber() != null ? req.getAccountNumber() : ("#" + req.getId());
        Long customerUserId = req.getCustomerUserId();

        virtualCardRepository.deleteByBankAccountRequestId(requestId);
        requestRepository.delete(req);

        long remaining = requestRepository.findByCustomerUserIdOrderByCreatedAtDesc(customerUserId).stream()
                .filter(r -> r.getBankId().equals(bank.getId()) && r.getStatus() == BankAccountRequestStatus.APPROVED)
                .count();
        if (remaining == 0) {
            jdbcTemplate.update("UPDATE upi_profiles SET active = FALSE WHERE user_id = ? AND bank_id = ?",
                    customerUserId, bank.getId());
        }

        auditService.record(managerUserId, AuditAction.ACCOUNT_CLOSED, "BANK_ACCOUNT_REQUEST",
                requestId.toString(),
                "Deleted customer bank account " + accNo + " at " + bank.getBankName());

        notificationService.send(
                customerUserId,
                NotificationType.ACCOUNT_STATUS,
                "Your bank account (" + accNo + ") at " + bank.getBankName() + " has been deleted by Bank Management.",
                requestId.toString()
        );
    }

    @Transactional(readOnly = true)
    public List<VirtualCardResponse> listVirtualCardsForBank(Long managerUserId) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No bank registered for this manager"));
        return virtualCardRepository.findByBankIdOrderByCreatedAtDesc(bank.getId()).stream()
                .map(vc -> toVirtualCardResponse(vc, bank.getBankName()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<VirtualCardResponse> listVirtualCardsForCustomer(Long customerUserId) {
        Map<Long, String> bankNames = new java.util.HashMap<>();
        for (Bank b : bankRepository.findAll()) {
            bankNames.put(b.getId(), b.getBankName());
        }
        return virtualCardRepository.findByCustomerUserIdOrderByCreatedAtDesc(customerUserId).stream()
                .filter(vc -> "PUBLISHED".equalsIgnoreCase(vc.getStatus()) || "FROZEN".equalsIgnoreCase(vc.getStatus()))
                .map(vc -> toVirtualCardResponse(vc, bankNames.getOrDefault(vc.getBankId(), "Partner Bank")))
                .toList();
    }

    @Transactional
    public VirtualCardResponse issueOrPublishVirtualCard(Long managerUserId, Long requestId, String network) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No bank registered for this manager"));
        if (bank.getStatus() != BankStatus.APPROVED) {
            throw new GenPayException("BANK_NOT_APPROVED",
                    "Your bank must be approved before publishing virtual cards", HttpStatus.FORBIDDEN);
        }

        BankAccountRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer account not found: " + requestId));
        if (!req.getBankId().equals(bank.getId())) {
            throw new GenPayException("FORBIDDEN", "This account belongs to another institution", HttpStatus.FORBIDDEN);
        }
        if (req.getStatus() != BankAccountRequestStatus.APPROVED || req.getAccountNumber() == null) {
            throw new GenPayException("ACCOUNT_NOT_APPROVED",
                    "Only approved customer accounts can receive a virtual card", HttpStatus.BAD_REQUEST);
        }

        Optional<VirtualCard> existing = virtualCardRepository.findByBankAccountRequestId(requestId);
        if (existing.isPresent()) {
            VirtualCard vc = existing.get();
            vc.setStatus("PUBLISHED");
            vc = virtualCardRepository.save(vc);
            return toVirtualCardResponse(vc, bank.getBankName());
        }

        String resolvedNetwork = (network != null && !network.isBlank())
                ? network.trim().toUpperCase()
                : "RUPAY";
        String uniqueCardNumber = generateUniqueCardNumber(resolvedNetwork);
        User customer = userRepository.findById(req.getCustomerUserId()).orElse(null);
        String holderName = customer != null && customer.getDisplayName() != null
                ? customer.getDisplayName().toUpperCase()
                : "VALUED CUSTOMER";

        YearMonth expiry = YearMonth.now(ZoneOffset.UTC).plusYears(5);
        String expMonth = String.format("%02d", expiry.getMonthValue());
        String expYear = String.valueOf(expiry.getYear());
        String cvv = String.format("%03d", 100 + secureRandom.nextInt(900));

        VirtualCard vc = new VirtualCard(
                bank.getId(),
                req.getId(),
                req.getCustomerUserId(),
                req.getAccountNumber(),
                uniqueCardNumber,
                holderName,
                expMonth,
                expYear,
                cvv,
                resolvedNetwork
        );
        vc = virtualCardRepository.save(vc);

        auditService.record(managerUserId, AuditAction.BANK_ACCOUNT_APPROVED, "VIRTUAL_CARD",
                vc.getId().toString(),
                "Published unique virtual " + resolvedNetwork + " card for account " + req.getAccountNumber());

        notificationService.send(
                req.getCustomerUserId(),
                NotificationType.BANK_ACCOUNT_APPROVAL,
                "Your " + bank.getBankName() + " " + resolvedNetwork + " Virtual ATM Card ending in "
                        + uniqueCardNumber.substring(uniqueCardNumber.length() - 4) + " has been published.",
                vc.getId().toString()
        );

        return toVirtualCardResponse(vc, bank.getBankName());
    }

    @Transactional
    public VirtualCardResponse toggleVirtualCardStatus(Long managerUserId, Long cardId, boolean freeze) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No bank registered for this manager"));
        VirtualCard vc = virtualCardRepository.findById(cardId)
                .orElseThrow(() -> new ResourceNotFoundException("Virtual card not found: " + cardId));
        if (!vc.getBankId().equals(bank.getId())) {
            throw new GenPayException("FORBIDDEN", "This virtual card belongs to another institution", HttpStatus.FORBIDDEN);
        }
        vc.setStatus(freeze ? "FROZEN" : "PUBLISHED");
        vc = virtualCardRepository.save(vc);
        return toVirtualCardResponse(vc, bank.getBankName());
    }

    @Transactional
    public VirtualCardResponse rotateVirtualCardToken(Long managerUserId, Long cardId) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No bank registered for this manager"));
        VirtualCard vc = virtualCardRepository.findById(cardId)
                .orElseThrow(() -> new ResourceNotFoundException("Virtual card not found: " + cardId));
        if (!vc.getBankId().equals(bank.getId())) {
            throw new GenPayException("FORBIDDEN", "This virtual card belongs to another institution", HttpStatus.FORBIDDEN);
        }
        String newNumber = generateUniqueCardNumber(vc.getNetwork());
        String newCvv = String.format("%03d", 100 + secureRandom.nextInt(900));
        vc.setCardNumber(newNumber);
        vc.setCvv(newCvv);
        vc = virtualCardRepository.save(vc);

        auditService.record(managerUserId, AuditAction.BANK_ACCOUNT_APPROVED, "VIRTUAL_CARD",
                vc.getId().toString(),
                "Rotated virtual card token for account " + vc.getAccountNumber());

        return toVirtualCardResponse(vc, bank.getBankName());
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getCustomerPassbookLedger(Long managerUserId, String accountNumber, String phoneNumber) {
        Bank bank = bankRepository.findByManagerUserId(managerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No bank registered for this manager"));

        String cleanAcc = accountNumber != null ? accountNumber.trim() : "";
        String cleanPhone = phoneNumber != null ? phoneNumber.replaceAll("[^0-9]", "") : "";
        if (cleanAcc.isEmpty() || cleanPhone.isEmpty()) {
            throw new GenPayException("INVALID_QUERY",
                    "Enter both Customer Account Number and Phone Number", HttpStatus.BAD_REQUEST);
        }

        BankAccountRequest req = requestRepository.findByBankIdOrderByCreatedAtDesc(bank.getId()).stream()
                .filter(r -> r.getAccountNumber() != null && r.getAccountNumber().equalsIgnoreCase(cleanAcc))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Account not found at " + bank.getBankName() + ": " + cleanAcc));

        User customer = userRepository.findById(req.getCustomerUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found"));

        Map<String, String> fd = parseFormData(req.getFormDataJson());
        List<String> registeredPhones = new java.util.ArrayList<>();
        if (customer.getPhoneNumber() != null) registeredPhones.add(customer.getPhoneNumber().replaceAll("[^0-9]", ""));
        if (fd.get("mobile_number") != null) registeredPhones.add(fd.get("mobile_number").replaceAll("[^0-9]", ""));
        try {
            List<String> upiPhones = jdbcTemplate.queryForList(
                    "SELECT phone_number FROM upi_profiles WHERE user_id = ?", String.class, customer.getId());
            for (String p : upiPhones) {
                if (p != null) registeredPhones.add(p.replaceAll("[^0-9]", ""));
            }
        } catch (Exception ignored) {
        }

        String last10Query = cleanPhone.length() > 10 ? cleanPhone.substring(cleanPhone.length() - 10) : cleanPhone;
        boolean phoneMatches = registeredPhones.stream().anyMatch(p -> {
            if (p.isEmpty()) return false;
            String p10 = p.length() > 10 ? p.substring(p.length() - 10) : p;
            return p.equals(cleanPhone) || p10.equals(last10Query);
        });

        if (!phoneMatches) {
            throw new GenPayException("PHONE_MISMATCH",
                    "Phone number does not match the registered mobile for account " + cleanAcc,
                    HttpStatus.BAD_REQUEST);
        }

        Account account = req.getLinkedAccountId() != null
                ? accountRepository.findById(req.getLinkedAccountId()).orElse(null)
                : accountRepository.findByUserId(customer.getId()).orElse(null);

        List<Map<String, Object>> entries = new java.util.ArrayList<>();
        if (account != null) {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    """
                    SELECT le.id, le.direction, le.amount_minor, le.created_at,
                           lt.type, lt.reference_type, lt.reference_id, lt.description
                    FROM ledger_entries le
                    JOIN ledger_transactions lt ON lt.id = le.ledger_transaction_id
                    WHERE le.account_id = ?
                    ORDER BY le.created_at ASC, le.id ASC
                    """,
                    account.getId()
            );

            long running = 0L;
            for (Map<String, Object> row : rows) {
                String dir = String.valueOf(row.get("direction"));
                long amt = ((Number) row.get("amount_minor")).longValue();
                running = "CREDIT".equalsIgnoreCase(dir) ? (running + amt) : (running - amt);

                Map<String, Object> entry = new java.util.LinkedHashMap<>();
                entry.put("id", row.get("id"));
                entry.put("direction", dir);
                entry.put("amountMinor", amt);
                entry.put("amountFormatted", com.genpay.common.MoneyUtils.formatInr(amt));
                entry.put("balanceAfterFormatted", com.genpay.common.MoneyUtils.formatInr(running));
                entry.put("type", row.get("type"));
                entry.put("referenceId", row.get("reference_id") != null ? row.get("reference_id") : ("TXN" + row.get("id")));
                entry.put("description", row.get("description") != null ? row.get("description") : dir + " Transaction");
                entry.put("createdAt", row.get("created_at"));
                entries.add(entry);
            }
            java.util.Collections.reverse(entries);
        }

        Map<String, Object> result = new java.util.LinkedHashMap<>();
        result.put("bankName", bank.getBankName());
        result.put("accountNumber", req.getAccountNumber());
        result.put("customerName", customer.getDisplayName());
        result.put("customerEmail", customer.getEmail());
        result.put("phoneNumber", registeredPhones.stream().filter(s -> !s.isEmpty()).findFirst().orElse(cleanPhone));
        result.put("accountType", fd.getOrDefault("account_type", "Savings Account"));
        result.put("status", req.getStatus().name());
        result.put("balanceFormatted", account != null ? com.genpay.common.MoneyUtils.formatInr(account.getBalanceMinor()) : "₹0.00");
        result.put("entries", entries);
        return result;
    }

    private String generateUniqueCardNumber(String network) {
        String bin = switch (network) {
            case "VISA" -> "4532";
            case "MASTERCARD" -> "5412";
            default -> "6521";
        };
        for (int attempt = 0; attempt < 50; attempt++) {
            StringBuilder sb = new StringBuilder(bin);
            for (int i = 0; i < 11; i++) {
                sb.append(secureRandom.nextInt(10));
            }
            sb.append(computeLuhnCheckDigit(sb.toString()));
            String candidate = sb.toString();
            if (!virtualCardRepository.existsByCardNumber(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to generate unique virtual card number");
    }

    private static int computeLuhnCheckDigit(String first15) {
        int sum = 0;
        for (int i = 0; i < first15.length(); i++) {
            int d = first15.charAt(first15.length() - 1 - i) - '0';
            if (i % 2 == 0) {
                d *= 2;
                if (d > 9) d -= 9;
            }
            sum += d;
        }
        return (10 - (sum % 10)) % 10;
    }

    private VirtualCardResponse toVirtualCardResponse(VirtualCard vc, String bankName) {
        return new VirtualCardResponse(
                vc.getId(),
                vc.getBankId(),
                bankName,
                vc.getBankAccountRequestId(),
                vc.getCustomerUserId(),
                vc.getAccountNumber(),
                vc.getCardNumber(),
                vc.getCardHolderName(),
                vc.getExpiryMonth(),
                vc.getExpiryYear(),
                vc.getCvv(),
                vc.getNetwork(),
                vc.getStatus(),
                vc.getCreatedAt()
        );
    }

    private void notifyAdmins(NotificationType type, String message, String referenceId) {
        List<User> admins = userRepository.findByRole(UserRole.ADMIN);
        for (User admin : admins) {
            notificationService.send(admin.getId(), type, message, referenceId);
        }
    }

    // ─── Mapping Helpers ─────────────────────────────────────────────────────

    private BankResponse toBankResponse(Bank bank) {
        User manager = userRepository.findById(bank.getManagerUserId()).orElse(null);
        return new BankResponse(
                bank.getId(),
                bank.getManagerUserId(),
                manager != null ? manager.getDisplayName() : "Bank Manager",
                manager != null ? manager.getEmail() : bank.getOrganizationEmail(),
                bank.getBankName(),
                bank.getOrganizationEmail(),
                bank.getAddress(),
                bank.getLocationImageProof(),
                bank.getBankLogo(),
                bank.getStatus(),
                bank.getRejectionReason(),
                parseFormSchema(bank.getFormSchemaJson()),
                bank.getReviewedAt(),
                bank.getCreatedAt()
        );
    }

    private BankAccountRequestResponse toRequestResponse(BankAccountRequest req) {
        Bank bank = bankRepository.findById(req.getBankId()).orElse(null);
        User customer = userRepository.findById(req.getCustomerUserId()).orElse(null);
        return new BankAccountRequestResponse(
                req.getId(),
                req.getBankId(),
                bank != null ? bank.getBankName() : "Unknown Bank",
                req.getCustomerUserId(),
                customer != null ? customer.getDisplayName() : "Customer",
                customer != null ? customer.getEmail() : "",
                customer != null ? customer.getPaymentId() : "",
                parseFormData(req.getFormDataJson()),
                req.getStatus(),
                req.getAccountNumber(),
                req.getLinkedAccountId(),
                req.getRejectionReason(),
                req.getReviewedAt(),
                req.getCreatedAt()
        );
    }

    private List<BankFormField> parseFormSchema(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<List<BankFormField>>() {});
        } catch (JsonProcessingException e) {
            return Collections.emptyList();
        }
    }

    private Map<String, String> parseFormData(String json) {
        if (json == null || json.isBlank()) return Collections.emptyMap();
        try {
            return objectMapper.readValue(json, new TypeReference<Map<String, String>>() {});
        } catch (JsonProcessingException e) {
            return Collections.emptyMap();
        }
    }
}
