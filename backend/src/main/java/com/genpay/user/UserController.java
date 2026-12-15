package com.genpay.user;

import com.genpay.config.GenPayPrincipal;
import com.genpay.user.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/users")
@Tag(name = "Users", description = "Profile management, security PIN, and privacy-preserving lookup")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    @Operation(summary = "Get current user profile")
    public ResponseEntity<UserProfileResponse> getCurrentProfile(@AuthenticationPrincipal GenPayPrincipal principal) {
        UserProfileResponse response = userService.getProfile(principal.userId());
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/me")
    @Operation(summary = "Update profile display name")
    public ResponseEntity<UserProfileResponse> updateProfile(@AuthenticationPrincipal GenPayPrincipal principal,
                                                             @Valid @RequestBody UpdateProfileRequest request) {
        UserProfileResponse response = userService.updateProfile(principal.userId(), request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/me/pin")
    @Operation(summary = "Set or update UPI transaction PIN", description = "Requires 4 or 6 digits, BCrypt hashed and verified for UPI transfers")
    public ResponseEntity<Map<String, String>> setPin(@AuthenticationPrincipal GenPayPrincipal principal,
                                                      @Valid @RequestBody SetPinRequest request) {
        userService.setOrChangePin(principal.userId(), request);
        return ResponseEntity.ok(Map.of("message", "UPI Payments PIN updated successfully"));
    }

    @PostMapping("/me/security-pin")
    @Operation(summary = "Set or update Customer Portal Account Security PIN (4 or 6 digits)")
    public ResponseEntity<Map<String, String>> setSecurityPin(@AuthenticationPrincipal GenPayPrincipal principal,
                                                              @Valid @RequestBody SetPinRequest request) {
        userService.setOrChangeSecurityPin(principal.userId(), request);
        return ResponseEntity.ok(Map.of("message", "Account Security PIN updated successfully"));
    }

    @PostMapping("/me/security-pin/verify")
    @Operation(summary = "Verify Customer Portal Account Security PIN before editing settings")
    public ResponseEntity<Map<String, Boolean>> verifySecurityPin(@AuthenticationPrincipal GenPayPrincipal principal,
                                                                  @RequestBody Map<String, String> body) {
        userService.verifySecurityPin(principal.userId(), body.get("pin"));
        return ResponseEntity.ok(Map.of("verified", true));
    }

    @PostMapping("/me/atm-pin")
    @Operation(summary = "Set or update 4-digit ATM Card PIN")
    public ResponseEntity<Map<String, String>> setAtmPin(@AuthenticationPrincipal GenPayPrincipal principal,
                                                         @Valid @RequestBody SetPinRequest request) {
        userService.setOrChangeAtmPin(principal.userId(), request);
        return ResponseEntity.ok(Map.of("message", "ATM Card PIN updated successfully"));
    }

    @PostMapping("/me/password")
    @Operation(summary = "Change login password")
    public ResponseEntity<Map<String, String>> changePassword(@AuthenticationPrincipal GenPayPrincipal principal,
                                                              @Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(principal.userId(), request);
        return ResponseEntity.ok(Map.of("message", "Password changed successfully"));
    }

    @GetMapping("/lookup")
    @Operation(summary = "Find user by Payment ID or Email", description = "Returns minimal name and paymentId for transaction confirmation")
    public ResponseEntity<UserLookupResponse> lookup(@RequestParam("paymentId") String paymentId) {
        UserLookupResponse response = userService.lookupUser(paymentId);
        return ResponseEntity.ok(response);
    }
}

