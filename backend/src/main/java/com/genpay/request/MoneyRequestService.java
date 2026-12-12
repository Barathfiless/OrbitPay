package com.genpay.request;

import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.common.MoneyUtils;
import com.genpay.common.exception.GenPayException;
import com.genpay.common.exception.ResourceNotFoundException;
import com.genpay.common.exception.SelfTransferException;
import com.genpay.notification.NotificationService;
import com.genpay.notification.NotificationType;
import com.genpay.realtime.RealtimeMessagingService;
import com.genpay.request.dto.ApproveMoneyRequest;
import com.genpay.request.dto.CreateMoneyRequest;
import com.genpay.request.dto.MoneyRequestResponse;
import com.genpay.transfer.TransferService;
import com.genpay.transfer.dto.CreateTransferRequest;
import com.genpay.transfer.dto.TransferResponse;
import com.genpay.user.User;
import com.genpay.user.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
public class MoneyRequestService {

    private final MoneyRequestRepository moneyRequestRepository;
    private final AccountRepository accountRepository;
    private final UserRepository userRepository;
    private final TransferService transferService;
    private final NotificationService notificationService;
    private final RealtimeMessagingService realtimeMessagingService;

    public MoneyRequestService(MoneyRequestRepository moneyRequestRepository,
                               AccountRepository accountRepository,
                               UserRepository userRepository,
                               TransferService transferService,
                               NotificationService notificationService,
                               RealtimeMessagingService realtimeMessagingService) {
        this.moneyRequestRepository = moneyRequestRepository;
        this.accountRepository = accountRepository;
        this.userRepository = userRepository;
        this.transferService = transferService;
        this.notificationService = notificationService;
        this.realtimeMessagingService = realtimeMessagingService;
    }

    @Transactional
    public MoneyRequestResponse createRequest(Long requesterUserId, CreateMoneyRequest request) {
        User requester = userRepository.findById(requesterUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + requesterUserId));

        String payerPaymentId = request.payerPaymentId().trim().toLowerCase();
        User payer = userRepository.findByPaymentIdOrEmail(payerPaymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Payer not found matching: " + request.payerPaymentId()));

        if (requesterUserId.equals(payer.getId())) {
            throw new SelfTransferException();
        }

        Account requesterAccount = accountRepository.findByUserId(requesterUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Requester wallet not found"));
        Account payerAccount = accountRepository.findByUserId(payer.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Payer wallet not found"));

        Instant expiresAt = Instant.now().plus(7, ChronoUnit.DAYS);
        MoneyRequest moneyRequest = new MoneyRequest(
                requesterAccount.getId(),
                payerAccount.getId(),
                request.amountMinor(),
                request.note(),
                expiresAt
        );

        moneyRequest = moneyRequestRepository.save(moneyRequest);

        notificationService.send(
                payer.getId(),
                NotificationType.REQUEST_RECEIVED,
                String.format("%s (%s) requested %s: %s",
                        requester.getDisplayName(), requester.getPaymentId(),
                        MoneyUtils.formatInr(request.amountMinor()),
                        request.note() != null ? request.note() : "No note"),
                moneyRequest.getId().toString()
        );

        MoneyRequestResponse out = enrich(moneyRequest);
        realtimeMessagingService.publishToUser(payer.getId(), "money-request", java.util.Map.of(
                "peerUserId", requesterUserId,
                "request", out
        ));
        realtimeMessagingService.publishToUser(requesterUserId, "money-request", java.util.Map.of(
                "peerUserId", payer.getId(),
                "request", out
        ));
        return out;
    }

    @Transactional(readOnly = true)
    public Page<MoneyRequestResponse> getRequests(Long userId, String direction, Pageable pageable) {
        Account account = accountRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User wallet not found"));

        if ("outgoing".equalsIgnoreCase(direction)) {
            return moneyRequestRepository.findByRequesterAccountIdOrderByCreatedAtDesc(account.getId(), pageable)
                    .map(this::enrich);
        } else {
            // Default to incoming requests (where the user is the payer)
            return moneyRequestRepository.findByPayerAccountIdOrderByCreatedAtDesc(account.getId(), pageable)
                    .map(this::enrich);
        }
    }

    @Transactional
    public MoneyRequestResponse approveRequest(Long payerUserId, Long requestId, ApproveMoneyRequest approveReq, String idempotencyKey) {
        Account payerAccount = accountRepository.findByUserId(payerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User wallet not found"));

        MoneyRequest request = moneyRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Money request not found: " + requestId));

        if (!request.getPayerAccountId().equals(payerAccount.getId())) {
            throw new GenPayException("FORBIDDEN", "You are not authorized to approve this request", HttpStatus.FORBIDDEN);
        }

        if (request.getStatus() != RequestStatus.PENDING) {
            throw new GenPayException("REQUEST_NOT_PENDING", "Request is already " + request.getStatus(), HttpStatus.CONFLICT);
        }

        if (request.getExpiresAt().isBefore(Instant.now())) {
            request.transitionTo(RequestStatus.EXPIRED);
            moneyRequestRepository.save(request);
            throw new GenPayException("REQUEST_EXPIRED", "This money request has expired", HttpStatus.BAD_REQUEST);
        }

        // State Machine Transition: PENDING -> APPROVED
        request.transitionTo(RequestStatus.APPROVED);

        Account requesterAccount = accountRepository.findById(request.getRequesterAccountId())
                .orElseThrow(() -> new ResourceNotFoundException("Requester wallet not found"));
        User requester = userRepository.findById(requesterAccount.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Requester user not found"));

        // Execute underlying transfer from payer to requester
        CreateTransferRequest transferReq = new CreateTransferRequest(
                requester.getPaymentId(),
                request.getAmountMinor(),
                "Approved request #" + request.getId() + (request.getNote() != null ? " - " + request.getNote() : ""),
                approveReq.pin()
        );

        TransferResponse transfer = transferService.sendMoney(payerUserId, idempotencyKey, transferReq);

        // Transition to COMPLETED
        request.transitionTo(RequestStatus.COMPLETED);
        request.setTransferId(transfer.id());
        request = moneyRequestRepository.save(request);

        notificationService.send(
                requester.getId(),
                NotificationType.REQUEST_APPROVED,
                String.format("Your request for %s has been approved and paid!", MoneyUtils.formatInr(request.getAmountMinor())),
                request.getId().toString()
        );

        MoneyRequestResponse out = enrich(request);
        realtimeMessagingService.publishToUser(requester.getId(), "money-request", java.util.Map.of(
                "peerUserId", payerUserId,
                "request", out
        ));
        realtimeMessagingService.publishToUser(payerUserId, "money-request", java.util.Map.of(
                "peerUserId", requester.getId(),
                "request", out
        ));
        return out;
    }

    @Transactional
    public MoneyRequestResponse declineRequest(Long payerUserId, Long requestId) {
        Account payerAccount = accountRepository.findByUserId(payerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User wallet not found"));

        MoneyRequest request = moneyRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Money request not found: " + requestId));

        if (!request.getPayerAccountId().equals(payerAccount.getId())) {
            throw new GenPayException("FORBIDDEN", "You are not authorized to decline this request", HttpStatus.FORBIDDEN);
        }

        request.transitionTo(RequestStatus.DECLINED);
        request = moneyRequestRepository.save(request);

        Account requesterAccount = accountRepository.findById(request.getRequesterAccountId()).orElse(null);
        if (requesterAccount != null && requesterAccount.getUserId() != null) {
            notificationService.send(
                    requesterAccount.getUserId(),
                    NotificationType.REQUEST_DECLINED,
                    "Your money request for " + MoneyUtils.formatInr(request.getAmountMinor()) + " was declined.",
                    request.getId().toString()
            );
        }

        MoneyRequestResponse out = enrich(request);
        if (requesterAccount != null && requesterAccount.getUserId() != null) {
            realtimeMessagingService.publishToUser(requesterAccount.getUserId(), "money-request", java.util.Map.of(
                    "peerUserId", payerUserId,
                    "request", out
            ));
        }
        realtimeMessagingService.publishToUser(payerUserId, "money-request", java.util.Map.of(
                "peerUserId", requesterAccount != null ? requesterAccount.getUserId() : 0L,
                "request", out
        ));
        return out;
    }

    @Transactional
    public MoneyRequestResponse cancelRequest(Long requesterUserId, Long requestId) {
        Account requesterAccount = accountRepository.findByUserId(requesterUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User wallet not found"));

        MoneyRequest request = moneyRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Money request not found: " + requestId));

        if (!request.getRequesterAccountId().equals(requesterAccount.getId())) {
            throw new GenPayException("FORBIDDEN", "You are not authorized to cancel this request", HttpStatus.FORBIDDEN);
        }

        request.transitionTo(RequestStatus.CANCELLED);
        request = moneyRequestRepository.save(request);

        return enrich(request);
    }

    private MoneyRequestResponse enrich(MoneyRequest r) {
        Account reqAcc = accountRepository.findById(r.getRequesterAccountId()).orElse(null);
        Account payAcc = accountRepository.findById(r.getPayerAccountId()).orElse(null);

        String reqPaymentId = "unknown";
        String reqName = "Unknown";
        if (reqAcc != null && reqAcc.getUserId() != null) {
            User u = userRepository.findById(reqAcc.getUserId()).orElse(null);
            if (u != null) {
                reqPaymentId = u.getPaymentId();
                reqName = u.getDisplayName();
            }
        }

        String payPaymentId = "unknown";
        String payName = "Unknown";
        if (payAcc != null && payAcc.getUserId() != null) {
            User u = userRepository.findById(payAcc.getUserId()).orElse(null);
            if (u != null) {
                payPaymentId = u.getPaymentId();
                payName = u.getDisplayName();
            }
        }

        return MoneyRequestResponse.from(r, reqPaymentId, reqName, payPaymentId, payName);
    }
}

