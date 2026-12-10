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
    @Operation(summary = "Set or update transaction PIN", description = "Requires 4-6 digits, BCrypt hashed and verified for transfers")
    public ResponseEntity<Map<String, String>> setPin(@AuthenticationPrincipal GenPayPrincipal principal,
                                                      @Valid @RequestBody SetPinRequest request) {
        userService.setOrChangePin(principal.userId(), request);
        return ResponseEntity.ok(Map.of("message", "Transaction PIN updated successfully"));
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

