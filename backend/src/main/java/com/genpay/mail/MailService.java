package com.genpay.mail;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.genpay.bank.Bank;
import com.genpay.bank.BankRepository;
import com.genpay.common.exception.GenPayException;
import com.genpay.common.exception.ResourceNotFoundException;
import com.genpay.mail.dto.*;
import com.genpay.notification.NotificationService;
import com.genpay.notification.NotificationType;
import com.genpay.user.User;
import com.genpay.user.UserRepository;
import com.genpay.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class MailService {

    private final PortalEmailRepository emailRepository;
    private final UserRepository userRepository;
    private final BankRepository bankRepository;
    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;

    public MailService(PortalEmailRepository emailRepository,
                       UserRepository userRepository,
                       BankRepository bankRepository,
                       NotificationService notificationService,
                       ObjectMapper objectMapper) {
        this.emailRepository = emailRepository;
        this.userRepository = userRepository;
        this.bankRepository = bankRepository;
        this.notificationService = notificationService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<MailContactDto> listContacts(Long myUserId) {
        User me = userRepository.findById(myUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Map<Long, String> bankByManager = new HashMap<>();
        for (Bank b : bankRepository.findAll()) {
            bankByManager.put(b.getManagerUserId(), b.getBankName());
        }

        List<MailContactDto> contacts = new ArrayList<>();
        if (me.getRole() == UserRole.ADMIN) {
            for (User u : userRepository.findByRole(UserRole.BANK_MANAGEMENT)) {
                contacts.add(new MailContactDto(
                        u.getId(),
                        u.getDisplayName(),
                        u.getEmail(),
                        u.getRole(),
                        bankByManager.getOrDefault(u.getId(), "Bank Management")
                ));
            }
        } else {
            for (User u : userRepository.findByRole(UserRole.ADMIN)) {
                contacts.add(new MailContactDto(
                        u.getId(),
                        u.getDisplayName(),
                        u.getEmail(),
                        u.getRole(),
                        "OrbitPay Super Admin"
                ));
            }
            for (User u : userRepository.findByRole(UserRole.BANK_MANAGEMENT)) {
                if (u.getId().equals(myUserId)) continue;
                contacts.add(new MailContactDto(
                        u.getId(),
                        u.getDisplayName(),
                        u.getEmail(),
                        u.getRole(),
                        bankByManager.getOrDefault(u.getId(), "Partner Bank")
                ));
            }
        }
        return contacts;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listMail(Long userId, String folder, String query) {
        String normalizedFolder = folder != null ? folder.trim().toUpperCase() : "INBOX";
        String q = query != null ? query.trim().toLowerCase() : "";

        Map<Long, String> bankByManager = new HashMap<>();
        for (Bank b : bankRepository.findAll()) {
            bankByManager.put(b.getManagerUserId(), b.getBankName());
        }

        List<PortalEmail> all = emailRepository.findAllForUser(userId);
        List<PortalEmailResponse> items = new ArrayList<>();

        for (PortalEmail e : all) {
            boolean isRecipient = e.getRecipientUserId().equals(userId);
            boolean isSender = e.getSenderUserId().equals(userId);
            boolean inTrash = (isRecipient && e.isDeletedByRecipient()) || (isSender && e.isDeletedBySender());
            boolean starred = (isRecipient && e.isStarredByRecipient()) || (isSender && e.isStarredBySender());

            boolean include = switch (normalizedFolder) {
                case "SENT" -> isSender && !e.isDeletedBySender();
                case "STARRED" -> starred && !inTrash;
                case "TRASH" -> inTrash;
                default -> isRecipient && !e.isDeletedByRecipient();
            };

            if (!include) continue;

            PortalEmailResponse dto = toResponse(e, userId, bankByManager);
            if (!q.isEmpty()) {
                boolean matches = containsIgnoreCase(dto.subject(), q)
                        || containsIgnoreCase(dto.body(), q)
                        || containsIgnoreCase(dto.senderName(), q)
                        || containsIgnoreCase(dto.senderEmail(), q)
                        || containsIgnoreCase(dto.senderBankName(), q)
                        || containsIgnoreCase(dto.recipientName(), q)
                        || containsIgnoreCase(dto.recipientEmail(), q)
                        || containsIgnoreCase(dto.recipientBankName(), q);
                if (!matches) continue;
            }
            items.add(dto);
        }

        long unreadCount = emailRepository
                .countByRecipientUserIdAndReadByRecipientFalseAndDeletedByRecipientFalse(userId);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("emails", items);
        res.put("unreadCount", unreadCount);
        return res;
    }

    @Transactional
    public PortalEmailResponse sendMail(Long senderUserId, SendMailRequest req) {
        User sender = userRepository.findById(senderUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Sender not found"));

        User recipient = null;
        if (req.recipientUserId() != null) {
            recipient = userRepository.findById(req.recipientUserId())
                    .orElseThrow(() -> new ResourceNotFoundException("Recipient user not found"));
        } else if (req.recipientEmail() != null && !req.recipientEmail().isBlank()) {
            recipient = userRepository.findByEmail(req.recipientEmail().trim().toLowerCase())
                    .orElseThrow(() -> new ResourceNotFoundException("No portal user found for email: " + req.recipientEmail()));
        } else {
            throw new GenPayException("RECIPIENT_REQUIRED", "Select or enter a recipient", HttpStatus.BAD_REQUEST);
        }

        if (recipient.getId().equals(senderUserId)) {
            throw new GenPayException("SELF_EMAIL", "Cannot send email to yourself", HttpStatus.BAD_REQUEST);
        }

        if (recipient.getRole() != UserRole.ADMIN && recipient.getRole() != UserRole.BANK_MANAGEMENT) {
            throw new GenPayException("INVALID_RECIPIENT",
                    "Internal Mail is available between Super Admin and Bank Management", HttpStatus.BAD_REQUEST);
        }

        String attachmentsJson = "[]";
        if (req.attachments() != null && !req.attachments().isEmpty()) {
            try {
                attachmentsJson = objectMapper.writeValueAsString(req.attachments());
            } catch (JsonProcessingException ex) {
                throw new IllegalStateException("Failed to serialize attachments", ex);
            }
        }

        PortalEmail email = new PortalEmail(
                senderUserId,
                recipient.getId(),
                req.subject().trim(),
                req.body().trim(),
                req.parentEmailId(),
                attachmentsJson
        );
        if (req.ccEmails() != null && !req.ccEmails().isBlank()) {
            email.setCcEmails(req.ccEmails().trim());
        }
        email = emailRepository.save(email);

        notificationService.send(
                recipient.getId(),
                NotificationType.ACCOUNT_STATUS,
                "New Mail from " + sender.getDisplayName() + ": " + email.getSubject(),
                email.getId().toString()
        );

        Map<Long, String> bankByManager = new HashMap<>();
        for (Bank b : bankRepository.findAll()) {
            bankByManager.put(b.getManagerUserId(), b.getBankName());
        }
        return toResponse(email, senderUserId, bankByManager);
    }

    @Transactional
    public PortalEmailResponse markRead(Long userId, Long emailId, boolean read) {
        PortalEmail email = getEmailOwnedByUser(userId, emailId);
        if (email.getRecipientUserId().equals(userId)) {
            email.setReadByRecipient(read);
            email = emailRepository.save(email);
        }
        return toResponse(email, userId, buildBankMap());
    }

    @Transactional
    public PortalEmailResponse toggleStar(Long userId, Long emailId) {
        PortalEmail email = getEmailOwnedByUser(userId, emailId);
        if (email.getRecipientUserId().equals(userId)) {
            email.setStarredByRecipient(!email.isStarredByRecipient());
        }
        if (email.getSenderUserId().equals(userId)) {
            email.setStarredBySender(!email.isStarredBySender());
        }
        email = emailRepository.save(email);
        return toResponse(email, userId, buildBankMap());
    }

    @Transactional
    public PortalEmailResponse setTrash(Long userId, Long emailId, boolean trashed) {
        PortalEmail email = getEmailOwnedByUser(userId, emailId);
        if (email.getRecipientUserId().equals(userId)) {
            email.setDeletedByRecipient(trashed);
        }
        if (email.getSenderUserId().equals(userId)) {
            email.setDeletedBySender(trashed);
        }
        email = emailRepository.save(email);
        return toResponse(email, userId, buildBankMap());
    }

    @Transactional
    public void deleteForever(Long userId, Long emailId) {
        PortalEmail email = getEmailOwnedByUser(userId, emailId);
        emailRepository.delete(email);
    }

    @Transactional(readOnly = true)
    public List<PortalEmailResponse> getThread(Long userId, Long emailId) {
        getEmailOwnedByUser(userId, emailId);
        List<PortalEmail> all = emailRepository.findAllForUser(userId);
        Map<Long, PortalEmail> byId = new HashMap<>();
        for (PortalEmail e : all) {
            byId.put(e.getId(), e);
        }
        Long targetRoot = findRootId(emailId, byId);
        Map<Long, String> bankByManager = buildBankMap();
        return all.stream()
                .filter(e -> findRootId(e.getId(), byId).equals(targetRoot))
                .sorted(Comparator.comparing(PortalEmail::getCreatedAt))
                .map(e -> toResponse(e, userId, bankByManager))
                .toList();
    }

    private Long findRootId(Long emailId, Map<Long, PortalEmail> byId) {
        Long curr = emailId;
        Set<Long> visited = new HashSet<>();
        while (curr != null && visited.add(curr)) {
            PortalEmail node = byId.get(curr);
            if (node == null || node.getParentEmailId() == null || !byId.containsKey(node.getParentEmailId())) {
                return curr;
            }
            curr = node.getParentEmailId();
        }
        return emailId;
    }

    private PortalEmail getEmailOwnedByUser(Long userId, Long emailId) {
        PortalEmail email = emailRepository.findById(emailId)
                .orElseThrow(() -> new ResourceNotFoundException("Email not found: " + emailId));
        if (!email.getSenderUserId().equals(userId) && !email.getRecipientUserId().equals(userId)) {
            throw new GenPayException("ACCESS_DENIED", "You do not have access to this email", HttpStatus.FORBIDDEN);
        }
        return email;
    }

    private Map<Long, String> buildBankMap() {
        Map<Long, String> bankByManager = new HashMap<>();
        for (Bank b : bankRepository.findAll()) {
            bankByManager.put(b.getManagerUserId(), b.getBankName());
        }
        return bankByManager;
    }

    private PortalEmailResponse toResponse(PortalEmail e, Long viewerId, Map<Long, String> bankByManager) {
        User sender = userRepository.findById(e.getSenderUserId()).orElse(null);
        User recipient = userRepository.findById(e.getRecipientUserId()).orElse(null);

        List<MailAttachmentDto> attachments = Collections.emptyList();
        if (e.getAttachmentsJson() != null && !e.getAttachmentsJson().isBlank()) {
            try {
                attachments = objectMapper.readValue(e.getAttachmentsJson(), new TypeReference<>() {});
            } catch (Exception ignored) {
            }
        }

        boolean isRecipient = e.getRecipientUserId().equals(viewerId);
        boolean isSender = e.getSenderUserId().equals(viewerId);
        boolean read = isRecipient ? e.isReadByRecipient() : true;
        boolean starred = (isRecipient && e.isStarredByRecipient()) || (isSender && e.isStarredBySender());
        boolean inTrash = (isRecipient && e.isDeletedByRecipient()) || (isSender && e.isDeletedBySender());

        String senderBank = sender != null && sender.getRole() == UserRole.BANK_MANAGEMENT
                ? bankByManager.getOrDefault(sender.getId(), "Partner Bank")
                : "OrbitPay Super Admin";
        String recipientBank = recipient != null && recipient.getRole() == UserRole.BANK_MANAGEMENT
                ? bankByManager.getOrDefault(recipient.getId(), "Partner Bank")
                : "OrbitPay Super Admin";

        return new PortalEmailResponse(
                e.getId(),
                e.getSenderUserId(),
                sender != null ? sender.getDisplayName() : "Portal User",
                sender != null ? sender.getEmail() : "",
                sender != null ? sender.getRole() : UserRole.BANK_MANAGEMENT,
                senderBank,
                e.getRecipientUserId(),
                recipient != null ? recipient.getDisplayName() : "Portal User",
                recipient != null ? recipient.getEmail() : "",
                recipient != null ? recipient.getRole() : UserRole.ADMIN,
                recipientBank,
                e.getSubject(),
                e.getBody(),
                e.getParentEmailId(),
                e.getCcEmails(),
                attachments,
                read,
                starred,
                inTrash,
                isSender,
                e.getCreatedAt()
        );
    }

    private static boolean containsIgnoreCase(String value, String q) {
        return value != null && value.toLowerCase().contains(q);
    }
}
