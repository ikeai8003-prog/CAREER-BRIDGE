package com.careerbridge.users;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user")
public class User {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "email", length = 191, nullable = true, unique = true)
    private String email;

    @Column(name = "phone", length = 64, nullable = true, unique = true)
    private String phone;

    @Column(name = "phoneCountryCode", length = 16, nullable = true)
    private String phoneCountryCode;

    @Column(name = "phoneNationalNumber", length = 32, nullable = true)
    private String phoneNationalNumber;

    @Column(name = "phoneVerified", nullable = false)
    private Boolean phoneVerified = false;

    @JsonIgnore
    @Column(name = "password", length = 191, nullable = false)
    private String password;

    @Column(name = "role", length = 191, nullable = false)
    private String role = "RETURNER";

    @Column(name = "status", length = 191, nullable = false)
    private String status = "ACTIVE";

    @Column(name = "mustChangePassword", nullable = false)
    private Boolean mustChangePassword = false;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.role == null || this.role.isBlank()) {
            this.role = "RETURNER";
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "ACTIVE";
        }
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getPhoneCountryCode() {
        return phoneCountryCode;
    }

    public void setPhoneCountryCode(String phoneCountryCode) {
        this.phoneCountryCode = phoneCountryCode;
    }

    public String getPhoneNationalNumber() {
        return phoneNationalNumber;
    }

    public void setPhoneNationalNumber(String phoneNationalNumber) {
        this.phoneNationalNumber = phoneNationalNumber;
    }

    public Boolean getPhoneVerified() {
        return phoneVerified != null && phoneVerified;
    }

    public void setPhoneVerified(Boolean phoneVerified) {
        this.phoneVerified = phoneVerified != null && phoneVerified;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Boolean getMustChangePassword() {
        return mustChangePassword != null && mustChangePassword;
    }

    public void setMustChangePassword(Boolean mustChangePassword) {
        this.mustChangePassword = mustChangePassword != null && mustChangePassword;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}

