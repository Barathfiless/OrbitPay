package com.genpay.auth;

import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.account.AccountType;
import com.genpay.account.dto.AccountResponse;
import com.genpay.auth.dto.AuthResponse;
import com.genpay.auth.dto.LoginRequest;
import com.genpay.auth.dto.RegisterRequest;
import com.genpay.common.audit.AuditAction;
import com.genpay.common.audit.AuditService;
import com.genpay.common.exception.GenPayException;
import com.genpay.config.JwtTokenProvider;
import com.genpay.user.User;
import com.genpay.user.UserRepository;
import com.genpay.user.UserRole;
import com.genpay.user.dto.UserProfileResponse;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;

    public AuthService(UserRepository userRepository,
                       AccountRepository accountRepository,
                       PasswordEncoder passwordEncoder,
                       JwtTokenProvider jwtTokenProvider,
                       AuditService auditService,
                       JdbcTemplate jdbcTemplate) {
        this.userRepository = userRepository;
        this.accountRepository = accountRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();

        if (userRepository.existsByEmail(email)) {
            throw new GenPayException("EMAIL_ALREADY_EXISTS", "A user with this email address already exists", HttpStatus.CONFLICT);
        }

        // Determine or generate unique payment ID (e.g. barath@genpay)
        String paymentId = request.paymentId();
        if (paymentId == null || paymentId.isBlank()) {
            String base = email.split("@")[0].replaceAll("[^a-zA-Z0-9._]", "").toLowerCase();
            paymentId = base + "@genpay";
        } else {
            paymentId = paymentId.trim().toLowerCase();
            if (!paymentId.contains("@")) {
                paymentId = paymentId + "@genpay";
            }
        }

        if (userRepository.existsByPaymentId(paymentId)) {
            // Append random digits to resolve collisions if auto-generated
            paymentId = paymentId.replace("@genpay", "") + (int)(Math.random() * 900 + 100) + "@genpay";
        }

        UserRole targetRole = (request.role() == UserRole.ADMIN)
                ? UserRole.ADMIN
                : (request.role() == UserRole.BANK_MANAGEMENT)
                        ? UserRole.BANK_MANAGEMENT
                        : UserRole.CUSTOMER;

        // 1. Create and persist User
        User user = new User(
                email,
                passwordEncoder.encode(request.password()),
                request.displayName().trim(),
                paymentId,
                targetRole
        );
        user = userRepository.save(user);

        // 2. Automatically create User's default wallet account with 25,000 GenPay coins
        Account account = new Account(user.getId(), AccountType.USER_WALLET, "INR");
        account.updateCachedBalance(2500000L); // Initial 25,000 coins (GenPay Money)
        account = accountRepository.save(account);

        // 3. Generate access JWT
        String token = jwtTokenProvider.generateToken(user.getId(), user.getEmail(), user.getRole().name());

        auditService.record(user.getId(), AuditAction.USER_REGISTERED, "USER", user.getId().toString(),
                "Registered with paymentId: " + paymentId);

        return new AuthResponse(
                token,
                UserProfileResponse.from(user),
                AccountResponse.from(account)
        );
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = request.email().trim().toLowerCase();

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        if (user.getStatus() == com.genpay.user.UserStatus.TERMINATED) {
            throw new GenPayException(
                    "ACCOUNT_TERMINATED",
                    "Your account has been terminated by Super Admin.",
                    HttpStatus.FORBIDDEN
            );
        }

        if (user.getRole() == UserRole.CUSTOMER) {
            Integer terminatedBankCount = jdbcTemplate.queryForObject(
                    """
                    SELECT COUNT(*) FROM banks b
                    WHERE b.status = 'TERMINATED' AND (
                        b.id IN (SELECT up.bank_id FROM upi_profiles up WHERE up.user_id = ?)
                        OR b.id IN (SELECT bar.bank_id FROM bank_account_requests bar WHERE bar.customer_user_id = ? AND bar.status = 'APPROVED')
                    )
                    """,
                    Integer.class,
                    user.getId(),
                    user.getId()
            );
            if (terminatedBankCount != null && terminatedBankCount > 0) {
                throw new GenPayException(
                        "ACCOUNT_TERMINATED",
                        "Your bank has been terminated by Super Admin.",
                        HttpStatus.FORBIDDEN
                );
            }
        }

        if (request.role() != null && user.getRole() != request.role()) {
            throw new GenPayException(
                    "ROLE_MISMATCH",
                    "Account is registered as " + user.getRole() + ", not " + request.role(),
                    HttpStatus.FORBIDDEN
            );
        }

        Account account = accountRepository.findByUserId(user.getId())
                .orElseThrow(() -> new GenPayException("ACCOUNT_NOT_FOUND", "Wallet account not found", HttpStatus.INTERNAL_SERVER_ERROR));

        String token = jwtTokenProvider.generateToken(user.getId(), user.getEmail(), user.getRole().name());

        return new AuthResponse(
                token,
                UserProfileResponse.from(user),
                AccountResponse.from(account)
        );
    }
}

