package com.genpay.orbit;

import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.admin.AdminService;
import com.genpay.admin.dto.LedgerVerificationReport;
import com.genpay.orbit.dto.OrbitSmsMessageDto;
import com.genpay.orbit.dto.OrbitSmsSessionResponse;
import com.genpay.orbit.dto.StartOrbitSessionRequest;
import com.genpay.user.User;
import com.genpay.user.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@DisplayName("Orbit Payments Offline SMS Chatbot & Ledger Tests")
class OrbitPaymentChatbotTest {

    @Autowired
    private OrbitPaymentService orbitPaymentService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private AdminService adminService;

    private String lastSystemBody(OrbitSmsSessionResponse res) {
        return res.messages().stream()
                .filter(m -> "SYSTEM".equals(m.sender()))
                .reduce((a, b) -> b)
                .map(OrbitSmsMessageDto::body)
                .orElse("");
    }

    private boolean hasCancelOption(OrbitSmsSessionResponse res) {
        return res.activeOptions().stream()
                .anyMatch(o -> "Cancel".equalsIgnoreCase(o.label()) || "Cancel".equalsIgnoreCase(o.value()));
    }

    @Test
    @DisplayName("Kickoff 'Banking', check Balance, Mini-Statements, Send Money mismatch & match, PIN Change, and Cancel")
    void testFullOrbitSmsBankingFlow() {
        // 1. Start session & kickoff with "Banking" for Demo Merchant (9876543210)
        OrbitSmsSessionResponse kickoff = orbitPaymentService.startOrGetSession(
                new StartOrbitSessionRequest(null, "9876543210", true),
                null
        );
        String sessionKey = kickoff.sessionKey();
        String menuText = lastSystemBody(kickoff);

        assertEquals("MAIN_MENU", kickoff.state());
        assertTrue(menuText.contains("USERNAME: Demo Merchant"));
        assertTrue(menuText.contains("PHONE NO.: 9876543210"));
        assertTrue(menuText.contains("1. Balance"));
        assertTrue(menuText.contains("2. Send Money"));
        assertTrue(menuText.contains("3. Mini-Statements"));
        assertTrue(menuText.contains("4. PIN Change"));
        assertTrue(hasCancelOption(kickoff), "Cancel button must always be present");

        // 2. Option 1: Balance -> asks PIN -> shows balance
        OrbitSmsSessionResponse askBalancePin = orbitPaymentService.processMessage(sessionKey, "9876543210", "1", null);
        assertEquals("PIN_FOR_BALANCE", askBalancePin.state());
        assertTrue(askBalancePin.pinInputExpected());
        assertTrue(hasCancelOption(askBalancePin));

        OrbitSmsSessionResponse balanceRes = orbitPaymentService.processMessage(sessionKey, "9876543210", "1234", null);
        assertEquals("POST_ACTION", balanceRes.state());
        assertTrue(lastSystemBody(balanceRes).contains("Available Balance:"));
        assertTrue(hasCancelOption(balanceRes));

        // 3. Option 3: Mini-Statements -> asks PIN -> shows ledger entries
        OrbitSmsSessionResponse askStmtPin = orbitPaymentService.processMessage(sessionKey, "9876543210", "3", null);
        assertEquals("PIN_FOR_STATEMENTS", askStmtPin.state());
        assertTrue(hasCancelOption(askStmtPin));

        OrbitSmsSessionResponse stmtRes = orbitPaymentService.processMessage(sessionKey, "9876543210", "1234", null);
        assertEquals("POST_ACTION", stmtRes.state());
        assertTrue(lastSystemBody(stmtRes).contains("Mini-Statements"));
        assertTrue(hasCancelOption(stmtRes));

        // 4. Option 2: Send Money -> mismatch returns "Both details are not match"
        OrbitSmsSessionResponse askAcc = orbitPaymentService.processMessage(sessionKey, "9876543210", "2", null);
        assertEquals("SEND_ACC_NO", askAcc.state());
        assertTrue(hasCancelOption(askAcc));

        OrbitSmsSessionResponse askMobMismatch = orbitPaymentService.processMessage(sessionKey, "9876543210", "ORBIT0100002", null);
        assertEquals("SEND_MOBILE", askMobMismatch.state());

        OrbitSmsSessionResponse mismatchRes = orbitPaymentService.processMessage(sessionKey, "9876543210", "9999999999", null);
        assertEquals("SEND_ACC_NO", mismatchRes.state());
        assertTrue(lastSystemBody(mismatchRes).contains("Both details are not match"));
        assertTrue(hasCancelOption(mismatchRes));

        // 5. Option 2: Send Money -> valid Acc.no + Mobile -> Amount -> PIN -> Transaction done
        User sender = userRepository.findByEmail("demo@genpay.com").orElseThrow();
        User receiver = userRepository.findByEmail("arjun@orbitpay.com").orElseThrow();
        long senderBefore = accountRepository.findByUserId(sender.getId()).orElseThrow().getBalanceMinor();
        long receiverBefore = accountRepository.findByUserId(receiver.getId()).orElseThrow().getBalanceMinor();

        orbitPaymentService.processMessage(sessionKey, "9876543210", "ORBIT0100002", null);
        OrbitSmsSessionResponse validatedRes = orbitPaymentService.processMessage(sessionKey, "9876543210", "9123456780", null);
        assertEquals("SEND_AMOUNT", validatedRes.state());
        assertTrue(lastSystemBody(validatedRes).contains("Details validated"));
        assertTrue(hasCancelOption(validatedRes));

        OrbitSmsSessionResponse askTxPin = orbitPaymentService.processMessage(sessionKey, "9876543210", "250", null);
        assertEquals("SEND_PIN", askTxPin.state());
        assertTrue(askTxPin.pinInputExpected());
        assertTrue(hasCancelOption(askTxPin));

        OrbitSmsSessionResponse txDoneRes = orbitPaymentService.processMessage(sessionKey, "9876543210", "1234", null);
        assertEquals("POST_ACTION", txDoneRes.state());
        assertTrue(lastSystemBody(txDoneRes).contains("Transaction done!"));
        assertTrue(hasCancelOption(txDoneRes));

        long senderAfter = accountRepository.findByUserId(sender.getId()).orElseThrow().getBalanceMinor();
        long receiverAfter = accountRepository.findByUserId(receiver.getId()).orElseThrow().getBalanceMinor();
        assertEquals(senderBefore - 25000L, senderAfter);
        assertEquals(receiverBefore + 25000L, receiverAfter);

        // 6. Cancel from any state resets to IDLE
        OrbitSmsSessionResponse pinPrompt = orbitPaymentService.processMessage(sessionKey, "9876543210", "4", null);
        assertEquals("PIN_FOR_PIN_CHANGE_VERIFY", pinPrompt.state());

        OrbitSmsSessionResponse cancelled = orbitPaymentService.processMessage(sessionKey, "9876543210", "Cancel", null);
        assertEquals("IDLE", cancelled.state());
        assertTrue(lastSystemBody(cancelled).toLowerCase().contains("cancelled"));
        assertTrue(hasCancelOption(cancelled));

        // 7. PIN Change end-to-end on Arjun Mehta (9123456780)
        OrbitSmsSessionResponse arjunSession = orbitPaymentService.startOrGetSession(
                new StartOrbitSessionRequest(null, "9123456780", true),
                null
        );
        String arjunKey = arjunSession.sessionKey();
        orbitPaymentService.processMessage(arjunKey, "9123456780", "4", null);
        OrbitSmsSessionResponse askNewPin = orbitPaymentService.processMessage(arjunKey, "9123456780", "1234", null);
        assertEquals("PIN_FOR_PIN_CHANGE_NEW", askNewPin.state());
        OrbitSmsSessionResponse pinChanged = orbitPaymentService.processMessage(arjunKey, "9123456780", "5678", null);
        assertEquals("POST_ACTION", pinChanged.state());
        assertTrue(lastSystemBody(pinChanged).contains("PIN Change successful"));

        // Verify new PIN works for Balance check
        orbitPaymentService.processMessage(arjunKey, "9123456780", "1", null);
        OrbitSmsSessionResponse arjunBal = orbitPaymentService.processMessage(arjunKey, "9123456780", "5678", null);
        assertEquals("POST_ACTION", arjunBal.state());
        assertTrue(lastSystemBody(arjunBal).contains("Available Balance:"));

        // 8. Verify all 5 global ledger invariants remain GREEN
        LedgerVerificationReport report = adminService.verifyAllInvariants();
        assertTrue(report.allPassed());
        assertEquals("GREEN", report.overallStatus());
    }
}
