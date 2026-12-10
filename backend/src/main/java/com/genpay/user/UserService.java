package com.genpay.user;

import com.genpay.common.audit.AuditAction;
import com.genpay.common.audit.AuditService;
import com.genpay.common.exception.GenPayException;
import com.genpay.common.exception.InvalidPinException;
import com.genpay.common.exception.ResourceNotFoundException;
import com.genpay.user.dto.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    @Value("${genpay.security.pin-max-attempts:5}")
    private int pinMaxAttempts;

    @Value("${genpay.security.pin-lockout-minutes:15}")
    private int pinLockoutMinutes;

    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       AuditService auditService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(Long userId) {
        User user = getUserOrThrow(userId);
        return UserProfileResponse.from(user);
    }

    @Transactional
    public UserProfileResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = getUserOrThrow(userId);
        user.setDisplayName(request.displayName().trim());
        if (request.phoneNumber() != null) {
            String digits = request.phoneNumber().replaceAll("[^0-9]", "");
            if (!digits.isEmpty() && (digits.length() < 7 || digits.length() > 15)) {
                throw new GenPayException("INVALID_PHONE", "Enter a valid phone number (7 to 15 digits)", HttpStatus.BAD_REQUEST);
            }
            user.setPhoneNumber(digits.isEmpty() ? null : digits);
        }
        user = userRepository.save(user);
        return UserProfileResponse.from(user);
    }

    @Transactional
    public void setOrChangePin(Long userId, SetPinRequest request) {
        User user = getUserOrThrow(userId);

        if (user.isPinSet()) {
            if (request.oldPin() == null || request.oldPin().isBlank()) {
                throw new GenPayException("OLD_PIN_REQUIRED", "Existing PIN must be verified before setting a new PIN", HttpStatus.BAD_REQUEST);
            }
            if (!passwordEncoder.matches(request.oldPin(), user.getPinHash())) {
                throw new InvalidPinException(pinMaxAttempts);
            }
        }

        user.setPinHash(passwordEncoder.encode(request.pin()));
        user.resetPinFailures();
        userRepository.save(user);

        auditService.record(userId, user.isPinSet() ? AuditAction.PIN_CHANGED : AuditAction.PIN_SET,
                "USER", userId.toString(), "Transaction PIN updated");
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = getUserOrThrow(userId);

        if (!passwordEncoder.matches(request.oldPassword(), user.getPasswordHash())) {
            throw new GenPayException("INVALID_PASSWORD", "Current password does not match", HttpStatus.BAD_REQUEST);
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        auditService.record(userId, AuditAction.PASSWORD_CHANGED, "USER", userId.toString(), "Password changed successfully");
    }

    @Transactional(readOnly = true)
    public UserLookupResponse lookupUser(String query) {
        if (query == null || query.isBlank()) {
            throw new GenPayException("QUERY_REQUIRED", "Payment ID or email query parameter is required", HttpStatus.BAD_REQUEST);
        }

        String normalized = query.trim().toLowerCase();
        User target = userRepository.findByPaymentIdOrEmail(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("User not found matching '" + query + "'"));

        // Privacy: Return ONLY displayName and paymentId!
        return new UserLookupResponse(target.getDisplayName(), target.getPaymentId());
    }

    public User getUserOrThrow(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + userId));
    }
}

