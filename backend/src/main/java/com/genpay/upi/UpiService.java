package com.genpay.upi;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.bank.*;
import com.genpay.common.MoneyUtils;
import com.genpay.common.exception.GenPayException;
import com.genpay.common.exception.ResourceNotFoundException;
import com.genpay.common.exception.SelfTransferException;
import com.genpay.notification.NotificationService;
import com.genpay.notification.NotificationType;
import com.genpay.realtime.RealtimeMessagingService;
import com.genpay.request.MoneyRequest;
import com.genpay.request.MoneyRequestRepository;
import com.genpay.request.MoneyRequestService;
import com.genpay.request.dto.CreateMoneyRequest;
import com.genpay.request.dto.MoneyRequestResponse;
import com.genpay.transfer.Transfer;
import com.genpay.transfer.TransferRepository;
import com.genpay.transfer.TransferService;
import com.genpay.transfer.dto.CreateTransferRequest;
import com.genpay.transfer.dto.TransferResponse;
import com.genpay.upi.dto.*;
import com.genpay.user.User;
import com.genpay.user.UserRepository;
import com.genpay.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;

@Service
public class UpiService {

    private static final List<String> PHONE_KEY_PRIORITY = List.of(
            "mobile_number", "phone_number", "phone", "mobile", "contact_number", "contact", "telephone"
    );

    private final UpiProfileRepository upiProfileRepository;
    private final UpiChatMessageRepository chatMessageRepository;
    private final BankRepository bankRepository;
    private final BankAccountRequestRepository bankAccountRequestRepository;
    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final TransferRepository transferRepository;
    private final MoneyRequestRepository moneyRequestRepository;
    private final TransferService transferService;
    private final MoneyRequestService moneyRequestService;
    private final NotificationService notificationService;
    private final RealtimeMessagingService realtimeMessagingService;
    private final ObjectMapper objectMapper;

    public UpiService(UpiProfileRepository upiProfileRepository,
                      UpiChatMessageRepository chatMessageRepository,
                      BankRepository bankRepository,
                      BankAccountRequestRepository bankAccountRequestRepository,
                      UserRepository userRepository,
                      AccountRepository accountRepository,
                      TransferRepository transferRepository,
                      MoneyRequestRepository moneyRequestRepository,
                      TransferService transferService,
                      MoneyRequestService moneyRequestService,
                      NotificationService notificationService,
                      RealtimeMessagingService realtimeMessagingService,
                      ObjectMapper objectMapper) {
        this.upiProfileRepository = upiProfileRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.bankRepository = bankRepository;
        this.bankAccountRequestRepository = bankAccountRequestRepository;
        this.userRepository = userRepository;
        this.accountRepository = accountRepository;
        this.transferRepository = transferRepository;
        this.moneyRequestRepository = moneyRequestRepository;
        this.transferService = transferService;
        this.moneyRequestService = moneyRequestService;
        this.notificationService = notificationService;
        this.realtimeMessagingService = realtimeMessagingService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public Optional<UpiProfileResponse> getMyUpiProfile(Long userId) {
        return upiProfileRepository.findByUserId(userId).map(this::toProfileResponse);
    }

    @Transactional(readOnly = true)
    public List<UpiBankOptionResponse> listBankOptions(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        List<Bank> approvedBanks = bankRepository.findByStatusOrderByCreatedAtDesc(BankStatus.APPROVED);
        List<BankAccountRequest> myApprovedAccounts = bankAccountRequestRepository
                .findByCustomerUserIdAndStatusOrderByCreatedAtDesc(userId, BankAccountRequestStatus.APPROVED);

        Map<Long, BankAccountRequest> byBankId = new HashMap<>();
        for (BankAccountRequest req : myApprovedAccounts) {
            byBankId.putIfAbsent(req.getBankId(), req);
        }

        List<UpiBankOptionResponse> options = new ArrayList<>();
        for (Bank bank : approvedBanks) {
            BankAccountRequest acct = byBankId.get(bank.getId());
            String linkedPhone = null;
            if (acct != null) {
                linkedPhone = extractPhoneFromFormData(acct.getFormDataJson());
                if (linkedPhone == null && user.getPhoneNumber() != null && !user.getPhoneNumber().isBlank()) {
                    linkedPhone = normalizeDigits(user.getPhoneNumber());
                }
            }
            options.add(new UpiBankOptionResponse(
                    bank.getId(),
                    bank.getBankName(),
                    bank.getOrganizationEmail(),
                    bank.getAddress(),
                    acct != null,
                    acct != null ? acct.getAccountNumber() : null,
                    linkedPhone != null && !linkedPhone.isBlank(),
                    maskPhone(linkedPhone)
            ));
        }
        return options;
    }

    @Transactional
    public UpiProfileResponse setupUpi(Long userId, SetupUpiRequest req) {
        String enteredDigits = normalizeDigits(req.phoneNumber());
        if (enteredDigits.length() < 7 || enteredDigits.length() > 15) {
            throw new GenPayException("INVALID_PHONE",
                    "Please enter a valid mobile number (7 to 15 digits)", HttpStatus.BAD_REQUEST);
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Bank bank = bankRepository.findById(req.bankId())
                .orElseThrow(() -> new ResourceNotFoundException("Selected bank not found"));

        if (bank.getStatus() != BankStatus.APPROVED) {
            throw new GenPayException("BANK_NOT_APPROVED",
                    "Selected bank is not approved for UPI transactions", HttpStatus.BAD_REQUEST);
        }

        List<BankAccountRequest> approvedAccts = bankAccountRequestRepository
                .findByBankIdAndCustomerUserIdAndStatusOrderByCreatedAtDesc(
                        bank.getId(), userId, BankAccountRequestStatus.APPROVED);

        if (approvedAccts.isEmpty()) {
            throw new GenPayException("BANK_ACCOUNT_NOT_LINKED",
                    "No approved bank account found with " + bank.getBankName() +
                            ". Please open and verify an account with this bank first.",
                    HttpStatus.BAD_REQUEST);
        }

        BankAccountRequest acct = approvedAccts.get(0);
        String bankLinkedPhone = extractPhoneFromFormData(acct.getFormDataJson());
        String effectiveLinkedPhone = (bankLinkedPhone != null && !bankLinkedPhone.isBlank())
                ? bankLinkedPhone
                : normalizeDigits(user.getPhoneNumber());

        if (effectiveLinkedPhone.isBlank()) {
            throw new GenPayException("PHONE_NOT_LINKED",
                    "No mobile number is linked to your " + bank.getBankName() +
                            " bank account yet. Please link your mobile number in Settings first.",
                    HttpStatus.BAD_REQUEST);
        }

        if (!phonesMatch(enteredDigits, effectiveLinkedPhone)) {
            throw new GenPayException("PHONE_MISMATCH",
                    "The phone number entered does not match the mobile number linked to your " +
                            bank.getBankName() + " account (" + maskPhone(effectiveLinkedPhone) + ").",
                    HttpStatus.BAD_REQUEST);
        }

        // Persist canonical phone number on user
        user.setPhoneNumber(enteredDigits);
        userRepository.save(user);

        String bankSlug = bank.getBankName().replaceAll("[^a-zA-Z0-9]", "").toLowerCase();
        if (bankSlug.isBlank()) bankSlug = "orbitbank";
        if (bankSlug.length() > 10) bankSlug = bankSlug.substring(0, 10);

        UpiProfile existing = upiProfileRepository.findByUserId(userId).orElse(null);
        String upiId;
        if (existing != null) {
            upiId = generateUpiId(user, enteredDigits, bankSlug, existing.getUpiId());
        } else {
            upiId = generateUpiId(user, enteredDigits, bankSlug, null);
        }

        String encodedName = URLEncoder.encode(user.getDisplayName(), StandardCharsets.UTF_8).replace("+", "%20");
        String qrPayload = "upi://pay?pa=" + upiId + "&pn=" + encodedName + "&bank=" + bankSlug + "&cu=INR";

        UpiProfile profile;
        if (existing != null) {
            existing.setBankId(bank.getId());
            existing.setBankAccountRequestId(acct.getId());
            existing.setPhoneNumber(enteredDigits);
            existing.setUpiId(upiId);
            existing.setQrPayload(qrPayload);
            existing.setActive(true);
            profile = upiProfileRepository.save(existing);
        } else {
            profile = new UpiProfile(userId, bank.getId(), acct.getId(), enteredDigits, upiId, qrPayload);
            profile = upiProfileRepository.save(profile);
        }

        notificationService.send(
                userId,
                NotificationType.ACCOUNT_STATUS,
                "UPI ID " + upiId + " created and linked to " + bank.getBankName() +
                        " (" + acct.getAccountNumber() + ").",
                profile.getId().toString()
        );

        return toProfileResponse(profile);
    }

    @Transactional(readOnly = true)
    public UpiResolveResponse resolveRecipient(String rawQuery) {
        User target = resolveUserEntity(rawQuery);
        UpiProfile upi = upiProfileRepository.findAllByActiveTrueOrderByCreatedAtDesc().stream()
                .filter(p -> p.getUserId().equals(target.getId()))
                .findFirst()
                .orElse(null);
        String bankName = upi != null
                ? bankRepository.findById(upi.getBankId()).map(Bank::getBankName).orElse(null)
                : bankAccountRequestRepository
                .findByCustomerUserIdAndStatusOrderByCreatedAtDesc(target.getId(), BankAccountRequestStatus.APPROVED)
                .stream()
                .findFirst()
                .flatMap(r -> bankRepository.findById(r.getBankId()))
                .map(Bank::getBankName)
                .orElse(null);

        return new UpiResolveResponse(
                target.getId(),
                target.getDisplayName(),
                target.getEmail(),
                target.getPaymentId(),
                upi != null ? upi.getUpiId() : null,
                bankName,
                extractCustomerPhoto(target.getId())
        );
    }

    @Transactional(readOnly = true)
    public List<UpiContactResponse> listContacts(Long myUserId) {
        Account myAccount = accountRepository.findByUserId(myUserId).orElse(null);
        List<User> allCustomers = userRepository.findByRole(UserRole.CUSTOMER);
        List<UpiChatMessage> recentChats = chatMessageRepository.findRecentForUser(myUserId);

        Map<Long, UpiProfile> profileByUserId = new HashMap<>();
        for (UpiProfile p : upiProfileRepository.findAllByActiveTrueOrderByCreatedAtDesc()) {
            profileByUserId.put(p.getUserId(), p);
        }

        Map<Long, String> bankNameById = new HashMap<>();
        for (Bank b : bankRepository.findAll()) {
            bankNameById.put(b.getId(), b.getBankName());
        }

        List<UpiContactResponse> contacts = new ArrayList<>();
        for (User peer : allCustomers) {
            if (peer.getId().equals(myUserId)) continue;

            UpiProfile peerUpi = profileByUserId.get(peer.getId());
            List<BankAccountRequest> peerApproved = bankAccountRequestRepository
                    .findByCustomerUserIdAndStatusOrderByCreatedAtDesc(peer.getId(), BankAccountRequestStatus.APPROVED);
            Account peerAccount = accountRepository.findByUserId(peer.getId()).orElse(null);

            String bankName = null;
            if (peerUpi != null) {
                bankName = bankNameById.get(peerUpi.getBankId());
            } else if (!peerApproved.isEmpty()) {
                bankName = bankNameById.get(peerApproved.get(0).getBankId());
            }

            // Compute most recent activity across chat text + transfers + money requests
            String lastMessage = null;
            Instant lastAt = null;

            for (UpiChatMessage msg : recentChats) {
                if (msg.getSenderUserId().equals(peer.getId()) || msg.getRecipientUserId().equals(peer.getId())) {
                    lastMessage = msg.getTextContent();
                    lastAt = msg.getCreatedAt();
                    break;
                }
            }

            if (myAccount != null && peerAccount != null) {
                List<Transfer> transfers = transferRepository.findTransfersBetweenAccounts(myAccount.getId(), peerAccount.getId());
                if (!transfers.isEmpty()) {
                    Transfer latest = transfers.get(transfers.size() - 1);
                    if (lastAt == null || latest.getCreatedAt().isAfter(lastAt)) {
                        lastAt = latest.getCreatedAt();
                        boolean sentByMe = latest.getSenderAccountId().equals(myAccount.getId());
                        lastMessage = (sentByMe ? "You paid " : "Paid you ") + MoneyUtils.formatInr(latest.getAmountMinor());
                    }
                }
                List<MoneyRequest> reqs = moneyRequestRepository.findRequestsBetweenAccounts(myAccount.getId(), peerAccount.getId());
                if (!reqs.isEmpty()) {
                    MoneyRequest latest = reqs.get(reqs.size() - 1);
                    if (lastAt == null || latest.getCreatedAt().isAfter(lastAt)) {
                        lastAt = latest.getCreatedAt();
                        boolean reqByMe = latest.getRequesterAccountId().equals(myAccount.getId());
                        lastMessage = (reqByMe ? "Requested " : "Requested from you ") +
                                MoneyUtils.formatInr(latest.getAmountMinor()) + " (" + latest.getStatus() + ")";
                    }
                }
            }

            contacts.add(new UpiContactResponse(
                    peer.getId(),
                    peer.getDisplayName(),
                    peer.getEmail(),
                    peer.getPaymentId(),
                    peerUpi != null ? peerUpi.getUpiId() : null,
                    peerUpi != null ? peerUpi.getPhoneNumber() : peer.getPhoneNumber(),
                    bankName,
                    peerAccount != null && !peerAccount.isClosed(),
                    lastMessage,
                    lastAt,
                    extractCustomerPhoto(peer.getId())
            ));
        }

        contacts.sort((a, b) -> {
            if (a.lastActivityAt() != null && b.lastActivityAt() != null) {
                return b.lastActivityAt().compareTo(a.lastActivityAt());
            }
            if (a.lastActivityAt() != null) return -1;
            if (b.lastActivityAt() != null) return 1;
            return a.displayName().compareToIgnoreCase(b.displayName());
        });

        return contacts;
    }

    @Transactional(readOnly = true)
    public List<UpiChatItemResponse> getConversation(Long myUserId, Long peerUserId) {
        User me = userRepository.findById(myUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        User peer = userRepository.findById(peerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Contact user not found"));

        List<UpiChatItemResponse> timeline = new ArrayList<>();

        // 1. Text chat messages
        for (UpiChatMessage msg : chatMessageRepository.findConversation(myUserId, peerUserId)) {
            boolean fromMe = msg.getSenderUserId().equals(myUserId);
            timeline.add(new UpiChatItemResponse(
                    "MSG_" + msg.getId(),
                    "TEXT",
                    fromMe,
                    msg.getSenderUserId(),
                    fromMe ? me.getDisplayName() : peer.getDisplayName(),
                    msg.getTextContent(),
                    null,
                    null,
                    "SENT",
                    null,
                    null,
                    msg.getCreatedAt()
            ));
        }

        // 2. Payments & Money Requests between wallet accounts
        Account myAccount = accountRepository.findByUserId(myUserId).orElse(null);
        Account peerAccount = accountRepository.findByUserId(peerUserId).orElse(null);

        if (myAccount != null && peerAccount != null) {
            for (Transfer t : transferRepository.findTransfersBetweenAccounts(myAccount.getId(), peerAccount.getId())) {
                boolean fromMe = t.getSenderAccountId().equals(myAccount.getId());
                timeline.add(new UpiChatItemResponse(
                        "TXN_" + t.getId(),
                        "PAYMENT",
                        fromMe,
                        fromMe ? myUserId : peerUserId,
                        fromMe ? me.getDisplayName() : peer.getDisplayName(),
                        t.getNote(),
                        t.getAmountMinor(),
                        MoneyUtils.formatInr(t.getAmountMinor()),
                        t.getStatus().name(),
                        "UPI-" + String.format("%08d", t.getId()),
                        null,
                        t.getCreatedAt()
                ));
            }

            for (MoneyRequest r : moneyRequestRepository.findRequestsBetweenAccounts(myAccount.getId(), peerAccount.getId())) {
                boolean fromMe = r.getRequesterAccountId().equals(myAccount.getId());
                timeline.add(new UpiChatItemResponse(
                        "REQ_" + r.getId(),
                        "REQUEST",
                        fromMe,
                        fromMe ? myUserId : peerUserId,
                        fromMe ? me.getDisplayName() : peer.getDisplayName(),
                        r.getNote(),
                        r.getAmountMinor(),
                        MoneyUtils.formatInr(r.getAmountMinor()),
                        r.getStatus().name(),
                        "REQ-" + String.format("%06d", r.getId()),
                        r.getId(),
                        r.getCreatedAt()
                ));
            }
        }

        timeline.sort(Comparator.comparing(UpiChatItemResponse::createdAt));
        return timeline;
    }

    @Transactional
    public UpiChatItemResponse sendChatMessage(Long myUserId, SendUpiChatTextRequest req) {
        if (myUserId.equals(req.peerUserId())) {
            throw new SelfTransferException();
        }
        User me = userRepository.findById(myUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        User peer = userRepository.findById(req.peerUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Recipient user not found"));

        UpiChatMessage msg = new UpiChatMessage(myUserId, peer.getId(), req.text().trim());
        msg = chatMessageRepository.save(msg);

        notificationService.send(
                peer.getId(),
                NotificationType.ACCOUNT_STATUS,
                "New UPI message from " + me.getDisplayName() + ": " + msg.getTextContent(),
                msg.getId().toString()
        );

        UpiChatItemResponse dtoForSender = new UpiChatItemResponse(
                "MSG_" + msg.getId(),
                "TEXT",
                true,
                myUserId,
                me.getDisplayName(),
                msg.getTextContent(),
                null,
                null,
                "SENT",
                null,
                null,
                msg.getCreatedAt()
        );
        UpiChatItemResponse dtoForRecipient = new UpiChatItemResponse(
                "MSG_" + msg.getId(),
                "TEXT",
                false,
                myUserId,
                me.getDisplayName(),
                msg.getTextContent(),
                null,
                null,
                "SENT",
                null,
                null,
                msg.getCreatedAt()
        );

        realtimeMessagingService.publishToUser(peer.getId(), "upi-chat", Map.of(
                "peerUserId", myUserId,
                "item", dtoForRecipient
        ));
        realtimeMessagingService.publishToUser(myUserId, "upi-chat", Map.of(
                "peerUserId", peer.getId(),
                "item", dtoForSender
        ));

        return dtoForSender;
    }

    public TransferResponse payViaUpi(Long userId, String idempotencyKey, UpiPayRequest req) {
        upiProfileRepository.findByUserId(userId)
                .filter(UpiProfile::isActive)
                .orElseThrow(() -> new GenPayException("UPI_NOT_ACTIVE",
                        "Please activate your UPI ID with a linked bank account and phone number first.",
                        HttpStatus.BAD_REQUEST));

        User recipient = (req.peerUserId() != null)
                ? userRepository.findById(req.peerUserId())
                        .orElseThrow(() -> new ResourceNotFoundException("Recipient user not found"))
                : resolveUserEntity(req.recipient());

        CreateTransferRequest transferReq = new CreateTransferRequest(
                recipient.getPaymentId(),
                req.amountMinor(),
                req.note() != null && !req.note().isBlank() ? req.note().trim() : "OrbitPay UPI Payment",
                req.pin()
        );

        return transferService.sendMoney(userId, idempotencyKey, transferReq);
    }

    public MoneyRequestResponse requestViaUpi(Long userId, UpiMoneyReqRequest req) {
        upiProfileRepository.findByUserId(userId)
                .filter(UpiProfile::isActive)
                .orElseThrow(() -> new GenPayException("UPI_NOT_ACTIVE",
                        "Please activate your UPI ID with a linked bank account and phone number first.",
                        HttpStatus.BAD_REQUEST));

        User payer = (req.peerUserId() != null)
                ? userRepository.findById(req.peerUserId())
                        .orElseThrow(() -> new ResourceNotFoundException("Contact user not found"))
                : resolveUserEntity(req.recipient());

        CreateMoneyRequest moneyReq = new CreateMoneyRequest(
                payer.getPaymentId(),
                req.amountMinor(),
                req.note() != null && !req.note().isBlank() ? req.note().trim() : "OrbitPay UPI Collect Request"
        );

        return moneyRequestService.createRequest(userId, moneyReq);
    }

    // ─── Internal Helpers ────────────────────────────────────────────────────

    private User resolveUserEntity(String rawQuery) {
        if (rawQuery == null || rawQuery.isBlank()) {
            throw new GenPayException("RECIPIENT_REQUIRED",
                    "Enter a UPI ID, phone number, email, or scan QR payload", HttpStatus.BAD_REQUEST);
        }

        String trimmed = rawQuery.trim();

        // Parse standard UPI QR payload if pasted/scanned: upi://pay?pa=...&pn=...
        if (trimmed.toLowerCase().startsWith("upi://")) {
            int qIdx = trimmed.indexOf('?');
            if (qIdx >= 0 && qIdx + 1 < trimmed.length()) {
                for (String pair : trimmed.substring(qIdx + 1).split("&")) {
                    String[] kv = pair.split("=", 2);
                    if (kv.length == 2 && "pa".equalsIgnoreCase(kv[0])) {
                        trimmed = java.net.URLDecoder.decode(kv[1], StandardCharsets.UTF_8);
                        break;
                    }
                }
            }
        }

        final String resolvedQuery = trimmed;
        String lower = resolvedQuery.toLowerCase();

        // 1. Direct UPI ID match
        Optional<UpiProfile> byUpi = upiProfileRepository.findByUpiIdIgnoreCase(lower);
        if (byUpi.isPresent()) {
            return userRepository.findById(byUpi.get().getUserId())
                    .orElseThrow(() -> new ResourceNotFoundException("User not found for UPI ID: " + resolvedQuery));
        }

        // 2. Payment ID or Email match
        Optional<User> byPayOrEmail = userRepository.findByPaymentIdOrEmail(lower);
        if (byPayOrEmail.isPresent()) {
            return byPayOrEmail.get();
        }

        // 3. Phone number match (exact digits or last 10 digits)
        String digits = normalizeDigits(resolvedQuery);
        if (digits.length() >= 7) {
            for (UpiProfile p : upiProfileRepository.findAllByActiveTrueOrderByCreatedAtDesc()) {
                if (phonesMatch(digits, p.getPhoneNumber())) {
                    return userRepository.findById(p.getUserId())
                            .orElseThrow(() -> new ResourceNotFoundException("User not found for phone: " + resolvedQuery));
                }
            }
            for (User u : userRepository.findByRole(UserRole.CUSTOMER)) {
                if (phonesMatch(digits, u.getPhoneNumber())) {
                    return u;
                }
            }
        }

        throw new ResourceNotFoundException("No OrbitPay user or UPI ID found matching: " + rawQuery);
    }

    private String extractCustomerPhoto(Long userId) {
        if (userId == null) return null;
        for (BankAccountRequest req : bankAccountRequestRepository.findByCustomerUserIdOrderByCreatedAtDesc(userId)) {
            if (req.getFormDataJson() == null || req.getFormDataJson().isBlank()) continue;
            try {
                Map<String, Object> data = objectMapper.readValue(
                        req.getFormDataJson(), new TypeReference<Map<String, Object>>() {});
                Object photo = data.get("passport_photo");
                if (photo == null) photo = data.get("customer_photo");
                if (photo instanceof String s && s.startsWith("data:image/")) {
                    return s;
                }
            } catch (Exception ignored) {
            }
        }
        return null;
    }

    private UpiProfileResponse toProfileResponse(UpiProfile p) {
        String bankName = bankRepository.findById(p.getBankId()).map(Bank::getBankName).orElse("Partner Bank");
        String accountNumber = bankAccountRequestRepository.findById(p.getBankAccountRequestId())
                .map(BankAccountRequest::getAccountNumber)
                .orElse(null);

        return new UpiProfileResponse(
                p.getId(),
                p.getUserId(),
                p.getBankId(),
                bankName,
                accountNumber,
                p.getPhoneNumber(),
                p.getUpiId(),
                p.getQrPayload(),
                p.isActive(),
                p.getCreatedAt()
        );
    }

    private String generateUpiId(User user, String digits, String bankSlug, String preferredExisting) {
        String prefix = user.getEmail().split("@")[0].replaceAll("[^a-zA-Z0-9]", "").toLowerCase();
        if (prefix.isBlank()) prefix = "user" + user.getId();
        String last4 = digits.length() >= 4 ? digits.substring(digits.length() - 4) : digits;
        String candidate = prefix + "." + last4 + "@ok" + bankSlug;

        if (candidate.equalsIgnoreCase(preferredExisting)) {
            return candidate;
        }
        if (!upiProfileRepository.existsByUpiIdIgnoreCase(candidate)) {
            return candidate;
        }
        return prefix + "." + user.getId() + last4 + "@ok" + bankSlug;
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
            for (Map.Entry<String, String> entry : map.entrySet()) {
                String k = entry.getKey() != null ? entry.getKey().toLowerCase() : "";
                if ((k.contains("mobile") || k.contains("phone") || k.contains("contact") || k.contains("tel"))
                        && entry.getValue() != null) {
                    String d = normalizeDigits(entry.getValue());
                    if (d.length() >= 7) return d;
                }
            }
        } catch (Exception ignored) {
        }
        return null;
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

    private static String maskPhone(String digits) {
        if (digits == null || digits.isBlank()) return null;
        if (digits.length() <= 4) return "••••" + digits;
        return "•".repeat(Math.max(4, digits.length() - 4)) + digits.substring(digits.length() - 4);
    }
}
