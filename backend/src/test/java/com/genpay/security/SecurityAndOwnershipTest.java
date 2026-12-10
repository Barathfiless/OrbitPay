package com.genpay.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.account.AccountType;
import com.genpay.auth.AuthService;
import com.genpay.auth.dto.AuthResponse;
import com.genpay.auth.dto.RegisterRequest;
import com.genpay.common.exception.InsufficientFundsException;
import com.genpay.common.exception.PerTransactionLimitExceededException;
import com.genpay.common.exception.SelfTransferException;
import com.genpay.transfer.TransferService;
import com.genpay.transfer.dto.CreateTransferRequest;
import com.genpay.user.UserService;
import com.genpay.user.dto.SetPinRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Security, Authorization & Ownership Enforcement Tests")
class SecurityAndOwnershipTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AuthService authService;

    @Autowired
    private UserService userService;

    @Autowired
    private TransferService transferService;

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private ObjectMapper objectMapper;

    private AuthResponse createRegisteredUser(String name) {
        String random = UUID.randomUUID().toString().substring(0, 6);
        RegisterRequest req = new RegisterRequest(
                name,
                name.toLowerCase() + "_" + random + "@example.com",
                "Password123!",
                name.toLowerCase() + "_" + random + "@genpay"
        );
        AuthResponse auth = authService.register(req);
        // Set PIN: "1234"
        userService.setOrChangePin(auth.user().id(), new SetPinRequest("1234", null));
        return auth;
    }

    @Test
    @DisplayName("Unauthenticated requests to protected endpoints should return 401")
    void testUnauthenticatedReturns401() throws Exception {
        mockMvc.perform(get("/api/accounts/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    @DisplayName("Non-admin user accessing admin endpoints should return 403 Forbidden")
    void testNonAdminAccessingAdminEndpointsForbidden() throws Exception {
        AuthResponse normalUser = createRegisteredUser("RegularUser");

        mockMvc.perform(get("/api/admin/verify")
                        .header("Authorization", "Bearer " + normalUser.token()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Self-transfers must be rejected")
    void testSelfTransferProhibited() {
        AuthResponse user = createRegisteredUser("SelfSender");

        CreateTransferRequest request = new CreateTransferRequest(
                user.user().paymentId(),
                5000L,
                "Self send attempt",
                "1234"
        );

        assertThrows(SelfTransferException.class, () ->
                transferService.sendMoney(user.user().id(), UUID.randomUUID().toString(), request)
        );
    }

    @Test
    @DisplayName("Transfers exceeding available balance must be rejected")
    void testInsufficientFundsRejected() {
        AuthResponse sender = createRegisteredUser("PoorSender");
        AuthResponse receiver = createRegisteredUser("ReceiverA");

        CreateTransferRequest request = new CreateTransferRequest(
                receiver.user().paymentId(),
                99999999L, // Excessive amount
                "Broke attempt",
                "1234"
        );

        assertThrows(InsufficientFundsException.class, () ->
                transferService.sendMoney(sender.user().id(), UUID.randomUUID().toString(), request)
        );
    }

    @Test
    @DisplayName("Transfers exceeding per-transaction limit must be rejected")
    void testPerTransactionLimitEnforced() {
        AuthResponse sender = createRegisteredUser("LimitSender");
        AuthResponse receiver = createRegisteredUser("ReceiverB");

        Account senderAcc = accountRepository.findByUserId(sender.user().id()).orElseThrow();
        senderAcc.setPerTxnLimitMinor(10000L); // Set ₹100 limit
        accountRepository.save(senderAcc);

        CreateTransferRequest request = new CreateTransferRequest(
                receiver.user().paymentId(),
                50000L, // ₹500 > ₹100 limit
                "Exceeds per-txn limit",
                "1234"
        );

        assertThrows(PerTransactionLimitExceededException.class, () ->
                transferService.sendMoney(sender.user().id(), UUID.randomUUID().toString(), request)
        );
    }
}

