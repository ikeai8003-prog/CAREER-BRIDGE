package com.careerbridge.security;

public class AuthenticatedUser {
    private final String id;
    private final String email;
    private final String role;
    private final String status;

    public AuthenticatedUser(String id, String email, String role, String status) {
        this.id = id;
        this.email = email;
        this.role = role;
        this.status = status;
    }

    public String getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getRole() {
        return role;
    }

    public String getStatus() {
        return status;
    }
}

