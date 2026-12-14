package com.genpay.orbit;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.bank.BankAccountRequest;
import com.genpay.bank.BankAccountRequestRepository;
import com.genpay.bank.BankAccountRequestStatus;
import com.genpay.common.MoneyUtils;
import com.genpay.common.audit.AuditAction;
import com.genpay.common.audit.AuditService;
import com.genpay.common.exception.GenPayException;
import com.genpay.common.exception.InvalidPinException;
import com.genpay.common.exception.PinLockedException;
import com.genpay.ledger.EntryDirection;
import com.genpay.ledger.LedgerEntry;
import com.genpay.ledger.LedgerEntryRepository;
import com.genpay.notification.NotificationService;
import com.genpay.notification.NotificationType;
import com.genpay.orbit.dto.*;
import com.genpay.realtime.RealtimeMessagingService;
import com.genpay.transfer.TransferService;
import com.genpay.transfer.dto.CreateTransferRequest;
import com.genpay.transfer.dto.TransferResponse;
import com.genpay.upi.UpiProfile;
import com.genpay.upi.UpiProfileRepository;
import com.genpay.user.User;
import com.genpay.user.UserRepository;
import com.genpay.user.UserStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class OrbitPaymentService {

    private static final Logger log = LoggerFactory.getLogger(OrbitPaymentService.class);
    private static final DateTimeFormatter SHORT_DT = DateTimeFormatter.ofPattern("dd MMM, hh:mm a")
            .withZone(ZoneId.of("Asia/Kolkata"));
    private static final List<String> PHONE_KEY_PRIORITY = List.of(
            "mobile_number", "phone_number", "phone", "mobile", "contact_number", "contact", "telephone"
    );

    private final OrbitSmsSessionRepository sessionRepository;
    private final OrbitSmsMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final BankAccountRequestRepository bankAccountRequestRepository;
    private final UpiProfileRepository upiProfileRepository;
    private final LedgerEntryRepository ledgerEntryRepository;
    private final TransferService transferService;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final RealtimeMessagingService realtimeMessagingService;
    private final ObjectMapper objectMapper;

    @Value("${genpay.security.pin-max-attempts:5}")
    private int pinMaxAttempts;

    @Value("${genpay.security.pin-lockout-minutes:15}")
    private int pinLockoutMinutes;

    public OrbitPaymentService(OrbitSmsSessionRepository sessionRepository,
                               OrbitSmsMessageRepository messageRepository,
                               UserRepository userRepository,
                               AccountRepository accountRepository,
                               BankAccountRequestRepository bankAccountRequestRepository,
                               UpiProfileRepository upiProfileRepository,
                               LedgerEntryRepository ledgerEntryRepository,
                               TransferService transferService,
                               PasswordEncoder passwordEncoder,
                               AuditService auditService,
                               NotificationService notificationService,
                               RealtimeMessagingService realtimeMessagingService,
                               ObjectMapper objectMapper) {
        this.sessionRepository = sessionRepository;
        this.messageRepository = messageRepository;
        this.userRepository = userRepository;
        this.accountRepository = accountRepository;
        this.bankAccountRequestRepository = bankAccountRequestRepository;
        this.upiProfileRepository = upiProfileRepository;
        this.ledgerEntryRepository = ledgerEntryRepository;
        this.transferService = transferService;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.realtimeMessagingService = realtimeMessagingService;
        this.objectMapper = objectMapper;
    }

    public OrbitSmsSessionResponse startOrGetSession(StartOrbitSessionRequest request, Long authenticatedUserId) {
        String key = (request != null && request.sessionKey() != null && !request.sessionKey().isBlank())
                ? request.sessionKey().trim()
                : UUID.randomUUID().toString();

        String normalizedPhone = normalizeDigits(request != null ? request.phoneNumber() : null);
        if (normalizedPhone.isBlank() && authenticatedUserId != null) {
            normalizedPhone = resolvePhoneForUserId(authenticatedUserId);
        }

        User matchedUser = resolveUserByPhone(normalizedPhone).orElse(null);
        if (matchedUser == null && authenticatedUserId != null) {
            matchedUser = userRepository.findById(authenticatedUserId).orElse(null);
        }

        OrbitSmsSession session = sessionRepository.findBySessionKey(key).orElse(null);
        if (session == null) {
            try {
                session = new OrbitSmsSession(
                        key,
                        !normalizedPhone.isBlank() ? normalizedPhone : null,
                        matchedUser != null ? matchedUser.getId() : null
                );
                session = sessionRepository.save(session);

                // Seed initial greeting if not auto-kicking off right away
                if (request == null || !request.autoKickoff()) {
                    appendSystemMessage(
                            session,
                            "Orbit Payments Offline SMS Gateway ready.\nSend \"Banking\" or tap Click me to start.",
                            OrbitSmsState.IDLE,
                            List.of(
                                    new OrbitMenuOption("Banking", "Banking", "primary"),
                                    new OrbitMenuOption("Cancel", "Cancel", "danger")
                            ),
                            null
                    );
                }
            } catch (DataIntegrityViolationException concurrentEx) {
                session = sessionRepository.findBySessionKey(key)
                        .orElseThrow(() -> concurrentEx);
            }
        } else if (!normalizedPhone.isBlank()) {
            session.setPhoneNumber(normalizedPhone);
            if (matchedUser != null) {
                session.setUserId(matchedUser.getId());
            }
            session.touch();
            session = sessionRepository.save(session);
        }

        if (request != null && request.autoKickoff()) {
            return processMessage(session.getSessionKey(), normalizedPhone, "Banking", authenticatedUserId);
        }

        return buildSessionResponse(session);
    }

    public OrbitSmsSessionResponse getSession(String sessionKey) {
        OrbitSmsSession session = sessionRepository.findBySessionKey(sessionKey)
                .orElseThrow(() -> new GenPayException("SESSION_NOT_FOUND", "Orbit SMS session not found", org.springframework.http.HttpStatus.NOT_FOUND));
        return buildSessionResponse(session);
    }

    public OrbitSmsSessionResponse processMessage(String sessionKey,
                                                  String phoneNumberOverride,
                                                  String rawMessage,
                                                  Long authenticatedUserId) {
        OrbitSmsSession session = sessionRepository.findBySessionKey(sessionKey)
                .orElseGet(() -> sessionRepository.save(new OrbitSmsSession(sessionKey, null, null)));

        String effectivePhone = normalizeDigits(phoneNumberOverride);
        if (effectivePhone.isBlank()) {
            effectivePhone = normalizeDigits(session.getPhoneNumber());
        }
        if (effectivePhone.isBlank() && authenticatedUserId != null) {
            effectivePhone = resolvePhoneForUserId(authenticatedUserId);
        }

        if (!effectivePhone.isBlank() && !effectivePhone.equals(session.getPhoneNumber())) {
            session.setPhoneNumber(effectivePhone);
            resolveUserByPhone(effectivePhone).ifPresent(u -> session.setUserId(u.getId()));
        } else if (session.getUserId() == null && !effectivePhone.isBlank()) {
            resolveUserByPhone(effectivePhone).ifPresent(u -> session.setUserId(u.getId()));
        }

        String text = rawMessage != null ? rawMessage.trim() : "";
        boolean isPinStep = isPinState(session.getState()) && !isCancelText(text) && !"banking".equalsIgnoreCase(text);
        appendUserMessage(session, isPinStep ? "••••" : text, isPinStep, session.getState());

        // 1. Global Cancel handling in EVERY menu
        if (isCancelText(text)) {
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.IDLE);
            sessionRepository.save(session);

            appendSystemMessage(
                    session,
                    "Transaction / menu cancelled.\nSend \"Banking\" anytime to start Orbit Payments again.",
                    OrbitSmsState.IDLE,
                    List.of(
                            new OrbitMenuOption("Banking", "Banking", "primary"),
                            new OrbitMenuOption("Cancel", "Cancel", "danger")
                    ),
                    Map.of("cancelled", true)
            );
            return buildSessionResponse(session);
        }

        // 2. Global "Banking" kickoff
        if ("banking".equalsIgnoreCase(text)) {
            return handleBankingKickoff(session, effectivePhone, authenticatedUserId);
        }

        // 3. Ensure user exists for active phone number
        User user = resolveSessionUser(session, effectivePhone, authenticatedUserId);
        if (user == null) {
            session.setState(OrbitSmsState.IDLE);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "No OrbitPay account found for this mobile number (" +
                            (effectivePhone.isBlank() ? "not provided" : effectivePhone) +
                            ").\nEnter a registered mobile number above and send \"Banking\".",
                    OrbitSmsState.IDLE,
                    withCancel(List.of(new OrbitMenuOption("Banking", "Banking", "primary"))),
                    null
            );
            return buildSessionResponse(session);
        }

        switch (session.getState()) {
            case IDLE -> {
                appendSystemMessage(
                        session,
                        "Send \"Banking\" to open your Orbit Payments menu.",
                        OrbitSmsState.IDLE,
                        withCancel(List.of(new OrbitMenuOption("Banking", "Banking", "primary"))),
                        null
                );
            }
            case MAIN_MENU, POST_ACTION -> handleMainMenuSelection(session, user, text);
            case PIN_FOR_BALANCE -> handleBalanceWithPin(session, user, text);
            case PIN_FOR_STATEMENTS -> handleMiniStatementsWithPin(session, user, text);
            case PIN_FOR_PIN_CHANGE_VERIFY -> handlePinChangeVerify(session, user, text);
            case PIN_FOR_PIN_CHANGE_NEW -> handlePinChangeNew(session, user, text);
            case SEND_ACC_NO -> handleSendAccNo(session, text);
            case SEND_MOBILE -> handleSendMobile(session, user, text);
            case SEND_AMOUNT -> handleSendAmount(session, user, text);
            case SEND_PIN -> handleSendPin(session, user, text);
        }

        return buildSessionResponse(session);
    }

    public Map<String, Object> handleIncomingSmsWebhook(IncomingSmsWebhookRequest request) {
        String normalized = normalizeDigits(request.from());
        OrbitSmsSession session = sessionRepository.findFirstByPhoneNumberOrderByUpdatedAtDesc(normalized)
                .orElseGet(() -> sessionRepository.save(new OrbitSmsSession(UUID.randomUUID().toString(), normalized, null)));

        OrbitSmsSessionResponse response = processMessage(session.getSessionKey(), normalized, request.body(), null);
        OrbitSmsMessageDto latestReply = response.messages().stream()
                .filter(m -> "SYSTEM".equals(m.sender()))
                .reduce((first, second) -> second)
                .orElse(null);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("sessionKey", response.sessionKey());
        out.put("phoneNumber", response.phoneNumber());
        out.put("state", response.state());
        out.put("reply", latestReply != null ? latestReply.body() : "");
        out.put("options", response.activeOptions());
        return out;
    }

    public Map<String, Object> getAuthenticatedContext(Long userId) {
        if (userId == null) {
            return Map.of("authenticated", false);
        }
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            return Map.of("authenticated", false);
        }
        String phone = resolvePhoneForUserId(userId);
        List<Map<String, String>> accounts = bankAccountRequestRepository
                .findByCustomerUserIdAndStatusOrderByCreatedAtDesc(userId, BankAccountRequestStatus.APPROVED)
                .stream()
                .map(r -> Map.of(
                        "accountNumber", r.getAccountNumber() != null ? r.getAccountNumber() : "",
                        "bankId", String.valueOf(r.getBankId())
                ))
                .toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("authenticated", true);
        res.put("displayName", user.getDisplayName());
        res.put("phoneNumber", phone);
        res.put("pinSet", user.isPinSet());
        res.put("accounts", accounts);
        return res;
    }

    // ─── State Handlers ──────────────────────────────────────────────────────

    private OrbitSmsSessionResponse handleBankingKickoff(OrbitSmsSession session,
                                                         String effectivePhone,
                                                         Long authenticatedUserId) {
        User user = resolveSessionUser(session, effectivePhone, authenticatedUserId);
        if (user == null) {
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.IDLE);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "Mobile number is not linked to any OrbitPay account.\nPlease enter a registered OrbitPay mobile number (e.g., 9876543210) or link your phone in OrbitPay Settings.",
                    OrbitSmsState.IDLE,
                    withCancel(List.of(new OrbitMenuOption("Banking", "Banking", "primary"))),
                    null
            );
            return buildSessionResponse(session);
        }

        if (user.getStatus() == UserStatus.TERMINATED) {
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.IDLE);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "This OrbitPay account has been terminated and cannot access Orbit Payments.",
                    OrbitSmsState.IDLE,
                    List.of(new OrbitMenuOption("Cancel", "Cancel", "danger")),
                    null
            );
            return buildSessionResponse(session);
        }

        String displayPhone = !effectivePhone.isBlank() ? effectivePhone : resolvePhoneForUserId(user.getId());
        session.setUserId(user.getId());
        if (!displayPhone.isBlank()) {
            session.setPhoneNumber(displayPhone);
        }
        session.clearPendingTransfer();
        session.setState(OrbitSmsState.MAIN_MENU);
        sessionRepository.save(session);

        String body = String.format(
                "Orbit Payments Banking\nUSERNAME: %s\nPHONE NO.: %s\n\nSelect an option:\n1. Balance\n2. Send Money\n3. Mini-Statements\n4. PIN Change",
                user.getDisplayName(),
                displayPhone.isBlank() ? "Not linked" : displayPhone
        );

        appendSystemMessage(
                session,
                body,
                OrbitSmsState.MAIN_MENU,
                mainMenuOptions(),
                Map.of(
                        "username", user.getDisplayName(),
                        "phoneNumber", displayPhone
                )
        );
        return buildSessionResponse(session);
    }

    private void handleMainMenuSelection(OrbitSmsSession session, User user, String text) {
        String lower = text.toLowerCase(Locale.ROOT);

        if (lower.equals("1") || lower.equals("balance") || lower.equals("1. balance")) {
            if (!user.isPinSet()) {
                appendPinNotSetMessage(session);
                return;
            }
            session.setState(OrbitSmsState.PIN_FOR_BALANCE);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "1. Balance\nEnter your 4–6 digit PIN Number for access:",
                    OrbitSmsState.PIN_FOR_BALANCE,
                    cancelOnlyOptions(),
                    null
            );
            return;
        }

        if (lower.equals("2") || lower.equals("send money") || lower.equals("2. send money") || lower.equals("send")) {
            if (!user.isPinSet()) {
                appendPinNotSetMessage(session);
                return;
            }
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.SEND_ACC_NO);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "2. Send Money\nPlease enter Recipient Acc.no (Account Number):",
                    OrbitSmsState.SEND_ACC_NO,
                    cancelOnlyOptions(),
                    null
            );
            return;
        }

        if (lower.equals("3") || lower.equals("mini-statements") || lower.equals("mini statements")
                || lower.equals("statements") || lower.equals("3. mini-statements")) {
            if (!user.isPinSet()) {
                appendPinNotSetMessage(session);
                return;
            }
            session.setState(OrbitSmsState.PIN_FOR_STATEMENTS);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "3. Mini-Statements\nEnter your 4–6 digit PIN Number for access:",
                    OrbitSmsState.PIN_FOR_STATEMENTS,
                    cancelOnlyOptions(),
                    null
            );
            return;
        }

        if (lower.equals("4") || lower.equals("pin change") || lower.equals("4. pin change") || lower.equals("pin")) {
            if (!user.isPinSet()) {
                session.setState(OrbitSmsState.PIN_FOR_PIN_CHANGE_NEW);
                sessionRepository.save(session);
                appendSystemMessage(
                        session,
                        "4. PIN Change\nEnter a new 4–6 digit Transaction PIN:",
                        OrbitSmsState.PIN_FOR_PIN_CHANGE_NEW,
                        cancelOnlyOptions(),
                        null
                );
                return;
            }
            session.setState(OrbitSmsState.PIN_FOR_PIN_CHANGE_VERIFY);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "4. PIN Change\nEnter your current 4–6 digit PIN Number for access:",
                    OrbitSmsState.PIN_FOR_PIN_CHANGE_VERIFY,
                    cancelOnlyOptions(),
                    null
            );
            return;
        }

        appendSystemMessage(
                session,
                "Please select a valid option:\n1. Balance\n2. Send Money\n3. Mini-Statements\n4. PIN Change",
                OrbitSmsState.MAIN_MENU,
                mainMenuOptions(),
                null
        );
    }

    private void handleBalanceWithPin(OrbitSmsSession session, User user, String pin) {
        String pinError = verifyPinOrErrorMessage(user, pin);
        if (pinError != null) {
            if (user.isPinLocked()) {
                session.setState(OrbitSmsState.IDLE);
                sessionRepository.save(session);
                appendSystemMessage(session, pinError, OrbitSmsState.IDLE,
                        withCancel(List.of(new OrbitMenuOption("Banking", "Banking", "primary"))), null);
            } else {
                appendSystemMessage(session, pinError, OrbitSmsState.PIN_FOR_BALANCE, cancelOnlyOptions(), null);
            }
            return;
        }

        Account account = accountRepository.findByUserId(user.getId()).orElse(null);
        String accNo = bankAccountRequestRepository
                .findByCustomerUserIdAndStatusOrderByCreatedAtDesc(user.getId(), BankAccountRequestStatus.APPROVED)
                .stream()
                .map(BankAccountRequest::getAccountNumber)
                .filter(Objects::nonNull)
                .findFirst()
                .orElse(account != null ? "WALLET-" + account.getId() : "N/A");

        String balanceText = account != null ? MoneyUtils.formatInr(account.getBalanceMinor()) : "₹0.00";
        String statusText = account != null ? account.getStatus().name() : "UNKNOWN";

        session.setState(OrbitSmsState.POST_ACTION);
        sessionRepository.save(session);

        appendSystemMessage(
                session,
                String.format(
                        "Balance Inquiry\nUSERNAME: %s\nPHONE NO.: %s\nACC.NO: %s\nAvailable Balance: %s\nStatus: %s",
                        user.getDisplayName(),
                        session.getPhoneNumber() != null ? session.getPhoneNumber() : "N/A",
                        accNo,
                        balanceText,
                        statusText
                ),
                OrbitSmsState.POST_ACTION,
                postActionOptions(),
                Map.of("balance", balanceText, "accountNumber", accNo)
        );
    }

    private void handleMiniStatementsWithPin(OrbitSmsSession session, User user, String pin) {
        String pinError = verifyPinOrErrorMessage(user, pin);
        if (pinError != null) {
            if (user.isPinLocked()) {
                session.setState(OrbitSmsState.IDLE);
                sessionRepository.save(session);
                appendSystemMessage(session, pinError, OrbitSmsState.IDLE,
                        withCancel(List.of(new OrbitMenuOption("Banking", "Banking", "primary"))), null);
            } else {
                appendSystemMessage(session, pinError, OrbitSmsState.PIN_FOR_STATEMENTS, cancelOnlyOptions(), null);
            }
            return;
        }

        Account account = accountRepository.findByUserId(user.getId()).orElse(null);
        List<LedgerEntry> entries = account != null
                ? ledgerEntryRepository.findByAccountIdWithTransaction(account.getId(), PageRequest.of(0, 6)).getContent()
                : List.of();

        StringBuilder sb = new StringBuilder();
        sb.append("Mini-Statements (").append(user.getDisplayName()).append(")\n");
        if (entries.isEmpty()) {
            sb.append("No recent transactions found.");
        } else {
            int idx = 1;
            for (LedgerEntry entry : entries) {
                String sign = entry.getDirection() == EntryDirection.CREDIT ? "+" : "-";
                String desc = entry.getLedgerTransaction().getDescription();
                if (desc != null && desc.length() > 38) {
                    desc = desc.substring(0, 35) + "...";
                }
                sb.append(idx++)
                        .append(") ")
                        .append(sign)
                        .append(MoneyUtils.formatInr(entry.getAmountMinor()))
                        .append(" | ")
                        .append(desc != null ? desc : entry.getLedgerTransaction().getType().name())
                        .append(" (")
                        .append(SHORT_DT.format(entry.getCreatedAt()))
                        .append(")\n");
            }
            if (account != null) {
                sb.append("Current Balance: ").append(MoneyUtils.formatInr(account.getBalanceMinor()));
            }
        }

        session.setState(OrbitSmsState.POST_ACTION);
        sessionRepository.save(session);

        appendSystemMessage(
                session,
                sb.toString().trim(),
                OrbitSmsState.POST_ACTION,
                postActionOptions(),
                Map.of("entryCount", entries.size())
        );
    }

    private void handlePinChangeVerify(OrbitSmsSession session, User user, String currentPin) {
        String pinError = verifyPinOrErrorMessage(user, currentPin);
        if (pinError != null) {
            if (user.isPinLocked()) {
                session.setState(OrbitSmsState.IDLE);
                sessionRepository.save(session);
                appendSystemMessage(session, pinError, OrbitSmsState.IDLE,
                        withCancel(List.of(new OrbitMenuOption("Banking", "Banking", "primary"))), null);
            } else {
                appendSystemMessage(session, pinError, OrbitSmsState.PIN_FOR_PIN_CHANGE_VERIFY, cancelOnlyOptions(), null);
            }
            return;
        }

        session.setState(OrbitSmsState.PIN_FOR_PIN_CHANGE_NEW);
        sessionRepository.save(session);
        appendSystemMessage(
                session,
                "Current PIN verified.\nEnter your new 4–6 digit Transaction PIN:",
                OrbitSmsState.PIN_FOR_PIN_CHANGE_NEW,
                cancelOnlyOptions(),
                null
        );
    }

    private void handlePinChangeNew(OrbitSmsSession session, User user, String newPin) {
        if (!newPin.matches("^\\d{4,6}$")) {
            appendSystemMessage(
                    session,
                    "PIN must be 4 to 6 numeric digits. Please enter your new PIN or tap Cancel:",
                    OrbitSmsState.PIN_FOR_PIN_CHANGE_NEW,
                    cancelOnlyOptions(),
                    null
            );
            return;
        }

        user.setPinHash(passwordEncoder.encode(newPin));
        user.resetPinFailures();
        userRepository.save(user);

        auditService.record(user.getId(), AuditAction.PIN_CHANGED, "USER", user.getId().toString(),
                "Transaction PIN changed via Orbit Payments SMS");
        notificationService.send(user.getId(), NotificationType.ACCOUNT_STATUS,
                "Your OrbitPay Transaction PIN was changed via Orbit Payments SMS.", user.getId().toString());

        session.setState(OrbitSmsState.POST_ACTION);
        sessionRepository.save(session);

        appendSystemMessage(
                session,
                "PIN Change successful!\nYour new Transaction PIN is active immediately.",
                OrbitSmsState.POST_ACTION,
                postActionOptions(),
                Map.of("pinChanged", true)
        );
    }

    private void handleSendAccNo(OrbitSmsSession session, String text) {
        String accNo = text.trim();
        if (accNo.length() < 4) {
            appendSystemMessage(
                    session,
                    "Please enter a valid Recipient Acc.no (Account Number) or tap Cancel:",
                    OrbitSmsState.SEND_ACC_NO,
                    cancelOnlyOptions(),
                    null
            );
            return;
        }

        session.setPendingRecipientAccNo(accNo);
        session.setState(OrbitSmsState.SEND_MOBILE);
        sessionRepository.save(session);

        appendSystemMessage(
                session,
                "Recipient Acc.no: " + accNo + "\nPlease enter Recipient Mobile Number:",
                OrbitSmsState.SEND_MOBILE,
                cancelOnlyOptions(),
                null
        );
    }

    private void handleSendMobile(OrbitSmsSession session, User senderUser, String text) {
        String enteredMobile = normalizeDigits(text);
        String accNo = session.getPendingRecipientAccNo();

        if (enteredMobile.length() < 7 || accNo == null || accNo.isBlank()) {
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.SEND_ACC_NO);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "Both details are not match\nPlease re-enter Recipient Acc.no (Account Number) or tap Cancel:",
                    OrbitSmsState.SEND_ACC_NO,
                    cancelOnlyOptions(),
                    Map.of("validationError", true)
            );
            return;
        }

        Optional<BankAccountRequest> reqOpt = bankAccountRequestRepository
                .findFirstByAccountNumberIgnoreCaseAndStatus(accNo.trim(), BankAccountRequestStatus.APPROVED);

        if (reqOpt.isEmpty()) {
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.SEND_ACC_NO);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "Both details are not match\nPlease re-enter Recipient Acc.no (Account Number) or tap Cancel:",
                    OrbitSmsState.SEND_ACC_NO,
                    cancelOnlyOptions(),
                    Map.of("validationError", true)
            );
            return;
        }

        BankAccountRequest targetAcct = reqOpt.get();
        User recipientUser = userRepository.findById(targetAcct.getCustomerUserId()).orElse(null);
        if (recipientUser == null || !recipientMatchesPhone(recipientUser, targetAcct, enteredMobile)) {
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.SEND_ACC_NO);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "Both details are not match\nPlease re-enter Recipient Acc.no (Account Number) or tap Cancel:",
                    OrbitSmsState.SEND_ACC_NO,
                    cancelOnlyOptions(),
                    Map.of("validationError", true)
            );
            return;
        }

        if (recipientUser.getId().equals(senderUser.getId())) {
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.SEND_ACC_NO);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "Cannot transfer to your own account.\nPlease enter another Recipient Acc.no or tap Cancel:",
                    OrbitSmsState.SEND_ACC_NO,
                    cancelOnlyOptions(),
                    null
            );
            return;
        }

        session.setPendingRecipientUserId(recipientUser.getId());
        session.setPendingRecipientAccNo(targetAcct.getAccountNumber());
        session.setPendingRecipientMobile(enteredMobile);
        session.setState(OrbitSmsState.SEND_AMOUNT);
        sessionRepository.save(session);

        appendSystemMessage(
                session,
                String.format(
                        "Details validated!\nRecipient: %s\nAcc.no: %s\nMobile: %s\n\nEnter amount to send (in ₹):",
                        recipientUser.getDisplayName(),
                        targetAcct.getAccountNumber(),
                        enteredMobile
                ),
                OrbitSmsState.SEND_AMOUNT,
                withCancel(List.of(
                        new OrbitMenuOption("₹100", "100", "default"),
                        new OrbitMenuOption("₹500", "500", "default"),
                        new OrbitMenuOption("₹1,000", "1000", "default")
                )),
                Map.of("recipientName", recipientUser.getDisplayName(), "accountNumber", targetAcct.getAccountNumber())
        );
    }

    private void handleSendAmount(OrbitSmsSession session, User senderUser, String text) {
        String cleaned = text.replace("₹", "").replace(",", "").trim();
        long amountMinor;
        try {
            BigDecimal rupees = new BigDecimal(cleaned);
            amountMinor = MoneyUtils.toPaise(rupees);
        } catch (Exception ex) {
            appendSystemMessage(
                    session,
                    "Enter a valid amount in Rupees (e.g. 500 or 250.50), or tap Cancel:",
                    OrbitSmsState.SEND_AMOUNT,
                    withCancel(List.of(
                            new OrbitMenuOption("₹100", "100", "default"),
                            new OrbitMenuOption("₹500", "500", "default")
                    )),
                    null
            );
            return;
        }

        if (amountMinor <= 0) {
            appendSystemMessage(
                    session,
                    "Amount must be greater than ₹0.00. Enter amount or tap Cancel:",
                    OrbitSmsState.SEND_AMOUNT,
                    cancelOnlyOptions(),
                    null
            );
            return;
        }

        Account senderAccount = accountRepository.findByUserId(senderUser.getId()).orElse(null);
        if (senderAccount != null && senderAccount.getBalanceMinor() < amountMinor) {
            appendSystemMessage(
                    session,
                    "Insufficient balance (" + MoneyUtils.formatInr(senderAccount.getBalanceMinor()) +
                            "). Enter a smaller amount or tap Cancel:",
                    OrbitSmsState.SEND_AMOUNT,
                    cancelOnlyOptions(),
                    null
            );
            return;
        }

        User recipient = session.getPendingRecipientUserId() != null
                ? userRepository.findById(session.getPendingRecipientUserId()).orElse(null)
                : null;
        String recipientLabel = recipient != null ? recipient.getDisplayName() : "Recipient";

        session.setPendingAmountMinor(amountMinor);
        session.setState(OrbitSmsState.SEND_PIN);
        sessionRepository.save(session);

        appendSystemMessage(
                session,
                String.format(
                        "Confirm Transfer\nTo: %s (%s)\nAmount: %s\n\nEnter your 4–6 digit PIN to complete transaction:",
                        recipientLabel,
                        session.getPendingRecipientAccNo(),
                        MoneyUtils.formatInr(amountMinor)
                ),
                OrbitSmsState.SEND_PIN,
                cancelOnlyOptions(),
                Map.of("amount", MoneyUtils.formatInr(amountMinor))
        );
    }

    private void handleSendPin(OrbitSmsSession session, User senderUser, String pin) {
        if (session.getPendingRecipientUserId() == null || session.getPendingAmountMinor() == null) {
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.MAIN_MENU);
            sessionRepository.save(session);
            appendSystemMessage(session, "Transfer session expired. Select an option:", OrbitSmsState.MAIN_MENU, mainMenuOptions(), null);
            return;
        }

        User recipient = userRepository.findById(session.getPendingRecipientUserId()).orElse(null);
        if (recipient == null) {
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.MAIN_MENU);
            sessionRepository.save(session);
            appendSystemMessage(session, "Recipient account is no longer available.", OrbitSmsState.MAIN_MENU, mainMenuOptions(), null);
            return;
        }

        try {
            TransferResponse tx = transferService.sendMoney(
                    senderUser.getId(),
                    UUID.randomUUID().toString(),
                    new CreateTransferRequest(
                            recipient.getPaymentId(),
                            session.getPendingAmountMinor(),
                            "Orbit Payments SMS (" + session.getPendingRecipientAccNo() + ")",
                            pin
                    )
            );

            Account updatedSender = accountRepository.findByUserId(senderUser.getId()).orElse(null);
            String remaining = updatedSender != null ? MoneyUtils.formatInr(updatedSender.getBalanceMinor()) : "—";
            String accNo = session.getPendingRecipientAccNo();
            long amt = session.getPendingAmountMinor();

            session.clearPendingTransfer();
            session.setState(OrbitSmsState.POST_ACTION);
            sessionRepository.save(session);

            appendSystemMessage(
                    session,
                    String.format(
                            "Transaction done!\nSent: %s\nTo: %s (%s)\nRef: TXN-%d\nRemaining Balance: %s",
                            MoneyUtils.formatInr(amt),
                            recipient.getDisplayName(),
                            accNo,
                            tx.id(),
                            remaining
                    ),
                    OrbitSmsState.POST_ACTION,
                    postActionOptions(),
                    Map.of(
                            "transactionDone", true,
                            "transferId", tx.id(),
                            "amount", MoneyUtils.formatInr(amt),
                            "remainingBalance", remaining
                    )
            );
        } catch (InvalidPinException ex) {
            appendSystemMessage(
                    session,
                    ex.getMessage() + "\nPlease re-enter your PIN or tap Cancel:",
                    OrbitSmsState.SEND_PIN,
                    cancelOnlyOptions(),
                    null
            );
        } catch (PinLockedException ex) {
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.IDLE);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    ex.getMessage(),
                    OrbitSmsState.IDLE,
                    withCancel(List.of(new OrbitMenuOption("Banking", "Banking", "primary"))),
                    null
            );
        } catch (GenPayException ex) {
            session.clearPendingTransfer();
            session.setState(OrbitSmsState.POST_ACTION);
            sessionRepository.save(session);
            appendSystemMessage(
                    session,
                    "Transaction failed: " + ex.getMessage(),
                    OrbitSmsState.POST_ACTION,
                    postActionOptions(),
                    null
            );
        }
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private String verifyPinOrErrorMessage(User user, String enteredPin) {
        if (user.getStatus() == UserStatus.TERMINATED) {
            return "Account is terminated and cannot transact.";
        }
        if (!user.isPinSet()) {
            return "Transaction PIN is not set. Please configure your PIN in OrbitPay Settings.";
        }
        if (user.isPinLocked()) {
            return "PIN is temporarily locked due to too many failed attempts. Please try again later.";
        }
        if (!passwordEncoder.matches(enteredPin, user.getPinHash())) {
            user.incrementPinFailure(pinMaxAttempts, pinLockoutMinutes);
            userRepository.save(user);
            if (user.isPinLocked()) {
                auditService.record(user.getId(), AuditAction.PIN_LOCKED, "USER", user.getId().toString(),
                        "PIN locked via Orbit Payments SMS");
                return "PIN locked after " + pinMaxAttempts + " failed attempts. Try again in " + pinLockoutMinutes + " minutes.";
            }
            int remaining = Math.max(0, pinMaxAttempts - user.getPinFailedAttempts());
            return "Invalid PIN. " + remaining + " attempt(s) remaining. Enter PIN or tap Cancel:";
        }
        user.resetPinFailures();
        userRepository.save(user);
        return null;
    }

    private void appendPinNotSetMessage(OrbitSmsSession session) {
        session.setState(OrbitSmsState.POST_ACTION);
        sessionRepository.save(session);
        appendSystemMessage(
                session,
                "Transaction PIN is not set on this account. Select 4. PIN Change or configure it in OrbitPay Settings.",
                OrbitSmsState.POST_ACTION,
                postActionOptions(),
                null
        );
    }

    private User resolveSessionUser(OrbitSmsSession session, String effectivePhone, Long authenticatedUserId) {
        if (!effectivePhone.isBlank()) {
            Optional<User> byPhone = resolveUserByPhone(effectivePhone);
            if (byPhone.isPresent()) {
                return byPhone.get();
            }
            return null;
        }
        if (session.getUserId() != null) {
            return userRepository.findById(session.getUserId()).orElse(null);
        }
        if (authenticatedUserId != null) {
            return userRepository.findById(authenticatedUserId).orElse(null);
        }
        return null;
    }

    private Optional<User> resolveUserByPhone(String digits) {
        if (digits == null || digits.length() < 7) return Optional.empty();
        Optional<User> exact = userRepository.findByPhoneNumber(digits);
        if (exact.isPresent()) return exact;

        Optional<UpiProfile> byUpi = upiProfileRepository.findByPhoneNumber(digits);
        if (byUpi.isPresent()) {
            return userRepository.findById(byUpi.get().getUserId());
        }

        for (User u : userRepository.findAll()) {
            if (u.getPhoneNumber() != null && phonesMatch(digits, u.getPhoneNumber())) {
                return Optional.of(u);
            }
        }
        for (UpiProfile p : upiProfileRepository.findAllByActiveTrueOrderByCreatedAtDesc()) {
            if (phonesMatch(digits, p.getPhoneNumber())) {
                return userRepository.findById(p.getUserId());
            }
        }
        for (BankAccountRequest req : bankAccountRequestRepository.findAll()) {
            if (req.getStatus() == BankAccountRequestStatus.APPROVED) {
                String formPhone = extractPhoneFromFormData(req.getFormDataJson());
                if (formPhone != null && phonesMatch(digits, formPhone)) {
                    return userRepository.findById(req.getCustomerUserId());
                }
            }
        }
        return Optional.empty();
    }

    private String resolvePhoneForUserId(Long userId) {
        if (userId == null) return "";
        User u = userRepository.findById(userId).orElse(null);
        if (u != null && u.getPhoneNumber() != null && !u.getPhoneNumber().isBlank()) {
            return normalizeDigits(u.getPhoneNumber());
        }
        Optional<UpiProfile> upi = upiProfileRepository.findByUserId(userId);
        if (upi.isPresent() && upi.get().getPhoneNumber() != null) {
            return normalizeDigits(upi.get().getPhoneNumber());
        }
        for (BankAccountRequest req : bankAccountRequestRepository
                .findByCustomerUserIdAndStatusOrderByCreatedAtDesc(userId, BankAccountRequestStatus.APPROVED)) {
            String extracted = extractPhoneFromFormData(req.getFormDataJson());
            if (extracted != null && !extracted.isBlank()) {
                return extracted;
            }
        }
        return "";
    }

    private boolean recipientMatchesPhone(User recipientUser, BankAccountRequest acct, String enteredDigits) {
        if (recipientUser.getPhoneNumber() != null && phonesMatch(enteredDigits, recipientUser.getPhoneNumber())) {
            return true;
        }
        String formPhone = extractPhoneFromFormData(acct.getFormDataJson());
        if (formPhone != null && phonesMatch(enteredDigits, formPhone)) {
            return true;
        }
        Optional<UpiProfile> upi = upiProfileRepository.findByUserId(recipientUser.getId());
        return upi.isPresent() && phonesMatch(enteredDigits, upi.get().getPhoneNumber());
    }

    private String extractPhoneFromFormData(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            Map<String, String> map = objectMapper.readValue(json, new TypeReference<>() {});
            for (String key : PHONE_KEY_PRIORITY) {
                for (Map.Entry<String, String> entry : map.entrySet()) {
                    if (entry.getKey() != null && entry.getKey().equalsIgnoreCase(key) && entry.getValue() != null) {
                        String d = normalizeDigits(entry.getValue());
                        if (d.length() >= 7) return d;
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private OrbitSmsMessageDto appendUserMessage(OrbitSmsSession session, String body, boolean masked, OrbitSmsState state) {
        OrbitSmsMessage msg = new OrbitSmsMessage(
                session.getId(),
                "USER",
                body,
                masked,
                state.name(),
                null,
                null
        );
        msg = messageRepository.save(msg);
        OrbitSmsMessageDto dto = toMessageDto(msg);
        realtimeMessagingService.publishToOrbitSession(session.getSessionKey(), "orbit-sms", dto);
        return dto;
    }

    private OrbitSmsMessageDto appendSystemMessage(OrbitSmsSession session,
                                                   String body,
                                                   OrbitSmsState state,
                                                   List<OrbitMenuOption> options,
                                                   Map<String, Object> metadata) {
        String optionsJson = writeJson(options);
        String metaJson = writeJson(metadata);
        OrbitSmsMessage msg = new OrbitSmsMessage(
                session.getId(),
                "SYSTEM",
                body,
                false,
                state.name(),
                optionsJson,
                metaJson
        );
        msg = messageRepository.save(msg);
        OrbitSmsMessageDto dto = toMessageDto(msg);
        realtimeMessagingService.publishToOrbitSession(session.getSessionKey(), "orbit-sms", dto);
        return dto;
    }

    private OrbitSmsSessionResponse buildSessionResponse(OrbitSmsSession session) {
        List<OrbitSmsMessageDto> messages = messageRepository.findBySessionIdOrderByCreatedAtAscIdAsc(session.getId())
                .stream()
                .map(this::toMessageDto)
                .toList();

        List<OrbitMenuOption> activeOptions = messages.stream()
                .filter(m -> "SYSTEM".equals(m.sender()))
                .reduce((first, second) -> second)
                .map(OrbitSmsMessageDto::options)
                .filter(opts -> opts != null && !opts.isEmpty())
                .orElseGet(() -> defaultOptionsForState(session.getState()));

        String accountHolderName = session.getUserId() != null
                ? userRepository.findById(session.getUserId()).map(User::getDisplayName).orElse(null)
                : null;

        return new OrbitSmsSessionResponse(
                session.getSessionKey(),
                session.getPhoneNumber(),
                accountHolderName,
                session.getState().name(),
                isPinState(session.getState()),
                activeOptions,
                messages
        );
    }

    private OrbitSmsMessageDto toMessageDto(OrbitSmsMessage msg) {
        List<OrbitMenuOption> options = readOptions(msg.getOptionsJson());
        Map<String, Object> metadata = readMetadata(msg.getMetadataJson());
        return new OrbitSmsMessageDto(
                msg.getId(),
                msg.getSender(),
                msg.getBody(),
                msg.isMasked(),
                msg.getMenuState(),
                options,
                metadata,
                msg.getCreatedAt()
        );
    }

    private List<OrbitMenuOption> mainMenuOptions() {
        return withCancel(List.of(
                new OrbitMenuOption("1. Balance", "1", "default"),
                new OrbitMenuOption("2. Send Money", "2", "default"),
                new OrbitMenuOption("3. Mini-Statements", "3", "default"),
                new OrbitMenuOption("4. PIN Change", "4", "default")
        ));
    }

    private List<OrbitMenuOption> postActionOptions() {
        return withCancel(List.of(
                new OrbitMenuOption("Main Menu", "Banking", "primary"),
                new OrbitMenuOption("1. Balance", "1", "default"),
                new OrbitMenuOption("2. Send Money", "2", "default"),
                new OrbitMenuOption("3. Mini-Statements", "3", "default"),
                new OrbitMenuOption("4. PIN Change", "4", "default")
        ));
    }

    private List<OrbitMenuOption> cancelOnlyOptions() {
        return List.of(new OrbitMenuOption("Cancel", "Cancel", "danger"));
    }

    private List<OrbitMenuOption> withCancel(List<OrbitMenuOption> items) {
        List<OrbitMenuOption> list = new ArrayList<>(items);
        list.add(new OrbitMenuOption("Cancel", "Cancel", "danger"));
        return list;
    }

    private List<OrbitMenuOption> defaultOptionsForState(OrbitSmsState state) {
        return switch (state) {
            case MAIN_MENU -> mainMenuOptions();
            case POST_ACTION -> postActionOptions();
            case IDLE -> withCancel(List.of(new OrbitMenuOption("Banking", "Banking", "primary")));
            default -> cancelOnlyOptions();
        };
    }

    private static boolean isPinState(OrbitSmsState state) {
        return state == OrbitSmsState.PIN_FOR_BALANCE
                || state == OrbitSmsState.PIN_FOR_STATEMENTS
                || state == OrbitSmsState.PIN_FOR_PIN_CHANGE_VERIFY
                || state == OrbitSmsState.PIN_FOR_PIN_CHANGE_NEW
                || state == OrbitSmsState.SEND_PIN;
    }

    private static boolean isCancelText(String text) {
        if (text == null) return false;
        String lower = text.trim().toLowerCase(Locale.ROOT);
        return lower.equals("cancel") || lower.equals("exit") || lower.equals("quit") || lower.equals("0");
    }

    private static String normalizeDigits(String raw) {
        if (raw == null) return "";
        return raw.replaceAll("[^0-9]", "");
    }

    private static boolean phonesMatch(String a, String b) {
        String da = normalizeDigits(a);
        String db = normalizeDigits(b);
        if (da.isBlank() || db.isBlank()) return false;
        if (da.equals(db)) return true;
        if (da.length() >= 10 && db.length() >= 10) {
            return da.substring(da.length() - 10).equals(db.substring(db.length() - 10));
        }
        return false;
    }

    private String writeJson(Object value) {
        if (value == null) return null;
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            log.warn("Failed to serialize JSON: {}", e.getMessage());
            return null;
        }
    }

    private List<OrbitMenuOption> readOptions(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private Map<String, Object> readMetadata(String json) {
        if (json == null || json.isBlank()) return Map.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Map.of();
        }
    }
}
