package com.careerbridge.finance;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "budgetplan")
public class BudgetPlan {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "monthYear", length = 191, nullable = false)
    private String monthYear;

    @Column(name = "expectedReturnSalary", nullable = false)
    private Double expectedReturnSalary = 6500.0;

    @Column(name = "otherIncome", nullable = false)
    private Double otherIncome = 0.0;

    @Column(name = "childcareExpense", nullable = false)
    private Double childcareExpense = 1400.0;

    @Column(name = "housingExpense", nullable = false)
    private Double housingExpense = 1800.0;

    @Column(name = "transportExpense", nullable = false)
    private Double transportExpense = 300.0;

    @Column(name = "healthcareExpense", nullable = false)
    private Double healthcareExpense = 350.0;

    @Column(name = "otherExpenses", nullable = false)
    private Double otherExpenses = 650.0;

    @Column(name = "targetSavings", nullable = false)
    private Double targetSavings = 2000.0;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.expectedReturnSalary == null) this.expectedReturnSalary = 6500.0;
        if (this.otherIncome == null) this.otherIncome = 0.0;
        if (this.childcareExpense == null) this.childcareExpense = 1400.0;
        if (this.housingExpense == null) this.housingExpense = 1800.0;
        if (this.transportExpense == null) this.transportExpense = 300.0;
        if (this.healthcareExpense == null) this.healthcareExpense = 350.0;
        if (this.otherExpenses == null) this.otherExpenses = 650.0;
        if (this.targetSavings == null) this.targetSavings = 2000.0;
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getMonthYear() { return monthYear; }
    public void setMonthYear(String monthYear) { this.monthYear = monthYear; }

    public Double getExpectedReturnSalary() { return expectedReturnSalary; }
    public void setExpectedReturnSalary(Double expectedReturnSalary) { this.expectedReturnSalary = expectedReturnSalary; }

    public Double getOtherIncome() { return otherIncome; }
    public void setOtherIncome(Double otherIncome) { this.otherIncome = otherIncome; }

    public Double getChildcareExpense() { return childcareExpense; }
    public void setChildcareExpense(Double childcareExpense) { this.childcareExpense = childcareExpense; }

    public Double getHousingExpense() { return housingExpense; }
    public void setHousingExpense(Double housingExpense) { this.housingExpense = housingExpense; }

    public Double getTransportExpense() { return transportExpense; }
    public void setTransportExpense(Double transportExpense) { this.transportExpense = transportExpense; }

    public Double getHealthcareExpense() { return healthcareExpense; }
    public void setHealthcareExpense(Double healthcareExpense) { this.healthcareExpense = healthcareExpense; }

    public Double getOtherExpenses() { return otherExpenses; }
    public void setOtherExpenses(Double otherExpenses) { this.otherExpenses = otherExpenses; }

    public Double getTargetSavings() { return targetSavings; }
    public void setTargetSavings(Double targetSavings) { this.targetSavings = targetSavings; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

