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
        boolean wasSet = user.isPinSet();
        verifyOldPinIfSet(wasSet, user.getPinHash(), request.oldPin(), "UPI PIN");

        user.setPinHash(passwordEncoder.encode(request.pin()));
        user.resetPinFailures();
        userRepository.save(user);

        auditService.record(userId, wasSet ? AuditAction.PIN_CHANGED : AuditAction.PIN_SET,
                "USER", userId.toString(), "UPI Payments PIN updated");
    }

    @Transactional
    public void setOrChangeSecurityPin(Long userId, SetPinRequest request) {
        if (!request.pin().matches("^(\\d{4}|\\d{6})$")) {
            throw new GenPayException("INVALID_SECURITY_PIN",
                    "Account Security PIN must be 4 or 6 numeric digits", HttpStatus.BAD_REQUEST);
        }
        User user = getUserOrThrow(userId);
        boolean wasSet = user.isSecurityPinSet();
        verifyOldPinIfSet(wasSet, user.getSecurityPinHash(), request.oldPin(), "Account Security PIN");

        user.setSecurityPinHash(passwordEncoder.encode(request.pin()));
        userRepository.save(user);

        auditService.record(userId, wasSet ? AuditAction.PIN_CHANGED : AuditAction.PIN_SET,
                "USER", userId.toString(), "Customer Portal Account Security PIN updated");
    }

    @Transactional(readOnly = true)
    public void verifySecurityPin(Long userId, String pin) {
        User user = getUserOrThrow(userId);
        if (!user.isSecurityPinSet()) {
            throw new GenPayException("SECURITY_PIN_NOT_SET",
                    "Customer Portal Account Security PIN is not set yet", HttpStatus.BAD_REQUEST);
        }
        if (pin == null || !passwordEncoder.matches(pin, user.getSecurityPinHash())) {
            throw new GenPayException("INVALID_SECURITY_PIN",
                    "Incorrect Account Security PIN", HttpStatus.UNAUTHORIZED);
        }
    }

    @Transactional
    public void setOrChangeAtmPin(Long userId, SetPinRequest request) {
        if (!request.pin().matches("^\\d{4}$")) {
            throw new GenPayException("INVALID_ATM_PIN",
                    "ATM Card PIN must be exactly 4 numeric digits", HttpStatus.BAD_REQUEST);
        }
        User user = getUserOrThrow(userId);
        boolean wasSet = user.isAtmPinSet();
        verifyOldPinIfSet(wasSet, user.getAtmPinHash(), request.oldPin(), "ATM Card PIN");

        user.setAtmPinHash(passwordEncoder.encode(request.pin()));
        userRepository.save(user);

        auditService.record(userId, wasSet ? AuditAction.PIN_CHANGED : AuditAction.PIN_SET,
                "USER", userId.toString(), "ATM Card PIN updated");
    }

    private void verifyOldPinIfSet(boolean isSet, String existingHash, String oldPin, String label) {
        if (isSet) {
            if (oldPin == null || oldPin.isBlank()) {
                throw new GenPayException("OLD_PIN_REQUIRED",
                        "Current " + label + " must be verified before setting a new PIN", HttpStatus.BAD_REQUEST);
            }
            if (!passwordEncoder.matches(oldPin, existingHash)) {
                throw new InvalidPinException(pinMaxAttempts);
            }
        }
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

