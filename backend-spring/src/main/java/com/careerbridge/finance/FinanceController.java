package com.careerbridge.finance;

import com.careerbridge.config.ApiException;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/finance")
public class FinanceController {

    private final BudgetPlanRepository budgetPlanRepository;
    private final SavingsGoalRepository savingsGoalRepository;

    public FinanceController(
            BudgetPlanRepository budgetPlanRepository,
            SavingsGoalRepository savingsGoalRepository
    ) {
        this.budgetPlanRepository = budgetPlanRepository;
        this.savingsGoalRepository = savingsGoalRepository;
    }

    @GetMapping({"/summary", "/budget"})
    @Transactional
    public Map<String, Object> summary() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<BudgetPlan> plans = budgetPlanRepository.findByUserIdOrderByMonthYearDesc(current.getId());
        BudgetPlan activePlan = plans.isEmpty() ? null : plans.get(0);
        if (activePlan == null) {
            BudgetPlan def = new BudgetPlan();
            def.setUserId(current.getId());
            def.setMonthYear(YearMonth.now().toString());
            def.setExpectedReturnSalary(6800.0);
            def.setOtherIncome(0.0);
            def.setChildcareExpense(1450.0);
            def.setHousingExpense(1900.0);
            def.setTransportExpense(250.0);
            def.setHealthcareExpense(320.0);
            def.setOtherExpenses(680.0);
            def.setTargetSavings(2200.0);
            activePlan = budgetPlanRepository.save(def);
            plans = List.of(activePlan);
        }
        List<SavingsGoal> goals = savingsGoalRepository.findByUserIdOrderByCreatedAtDesc(current.getId());

        double totalIncome = activePlan.getExpectedReturnSalary() + activePlan.getOtherIncome();
        double totalExpenses = activePlan.getChildcareExpense() + activePlan.getHousingExpense()
                + activePlan.getTransportExpense() + activePlan.getHealthcareExpense() + activePlan.getOtherExpenses();
        double monthlySurplus = totalIncome - totalExpenses;

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("totalIncome", totalIncome);
        metrics.put("totalExpenses", totalExpenses);
        metrics.put("monthlySurplus", monthlySurplus);
        metrics.put("netSavings", monthlySurplus);
        metrics.put("savingsRate", totalIncome > 0 ? Math.round((monthlySurplus / totalIncome) * 100) : 0);
        metrics.put("totalGoalSaved", goals.stream().mapToDouble(SavingsGoal::getCurrentAmount).sum());
        metrics.put("totalGoalTarget", goals.stream().mapToDouble(SavingsGoal::getTargetAmount).sum());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("budget", activePlan);
        resp.put("budgetPlan", activePlan);
        resp.put("plans", plans);
        resp.put("goals", goals);
        resp.put("summary", metrics);
        resp.put("metrics", metrics);
        return resp;
    }

    @PostMapping("/budget")
    @Transactional
    public Map<String, Object> upsertBudget(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String monthYear = body.get("monthYear") != null && !body.get("monthYear").toString().isBlank()
                ? body.get("monthYear").toString().trim()
                : YearMonth.now().toString();

        BudgetPlan plan = budgetPlanRepository.findByUserIdAndMonthYear(current.getId(), monthYear)
                .orElseGet(() -> {
                    BudgetPlan bp = new BudgetPlan();
                    bp.setUserId(current.getId());
                    bp.setMonthYear(monthYear);
                    return bp;
                });

        if (body.get("expectedReturnSalary") instanceof Number n) plan.setExpectedReturnSalary(n.doubleValue());
        if (body.get("otherIncome") instanceof Number n) plan.setOtherIncome(n.doubleValue());
        if (body.get("childcareExpense") instanceof Number n) plan.setChildcareExpense(n.doubleValue());
        if (body.get("housingExpense") instanceof Number n) plan.setHousingExpense(n.doubleValue());
        if (body.get("transportExpense") instanceof Number n) plan.setTransportExpense(n.doubleValue());
        if (body.get("healthcareExpense") instanceof Number n) plan.setHealthcareExpense(n.doubleValue());
        if (body.get("otherExpenses") instanceof Number n) plan.setOtherExpenses(n.doubleValue());
        if (body.get("targetSavings") instanceof Number n) plan.setTargetSavings(n.doubleValue());
        if (body.containsKey("notes")) plan.setNotes(body.get("notes") != null ? body.get("notes").toString() : null);

        budgetPlanRepository.save(plan);
        return Map.of("message", "Budget plan saved", "budget", plan, "budgetPlan", plan);
    }

    @GetMapping({"/goals", "/savings"})
    public Map<String, Object> listGoals() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        return Map.of("goals", savingsGoalRepository.findByUserIdOrderByCreatedAtDesc(current.getId()));
    }

    @PostMapping({"/goals", "/savings"})
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createGoal(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String title = body.get("title") != null ? body.get("title").toString().trim() : null;
        if (title == null || title.isBlank() || !(body.get("targetAmount") instanceof Number target)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Goal title and targetAmount are required.");
        }

        SavingsGoal goal = new SavingsGoal();
        goal.setUserId(current.getId());
        goal.setTitle(title);
        goal.setTargetAmount(target.doubleValue());
        goal.setCurrentAmount(body.get("currentAmount") instanceof Number c ? c.doubleValue() : 0.0);
        if (body.get("targetDate") != null && !body.get("targetDate").toString().isBlank()) {
            try {
                goal.setTargetDate(Instant.parse(body.get("targetDate").toString()));
            } catch (Exception ignored) {
            }
        }
        savingsGoalRepository.save(goal);
        return Map.of("message", "Savings goal created", "goal", goal);
    }

    @RequestMapping(value = {"/goals/{id}", "/savings/{id}"}, method = {RequestMethod.PUT, RequestMethod.PATCH})
    @Transactional
    public Map<String, Object> updateGoal(@PathVariable String id, @RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        SavingsGoal goal = savingsGoalRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Goal not found."));
        if (!current.getId().equals(goal.getUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized.");
        }
        if (body.get("currentAmount") instanceof Number c) goal.setCurrentAmount(Math.max(0.0, c.doubleValue()));
        if (body.get("targetAmount") instanceof Number t) goal.setTargetAmount(Math.max(1.0, t.doubleValue()));
        if (body.get("title") != null && !body.get("title").toString().isBlank()) goal.setTitle(body.get("title").toString().trim());
        savingsGoalRepository.save(goal);
        return Map.of("message", "Goal updated", "goal", goal);
    }

    @DeleteMapping({"/goals/{id}", "/savings/{id}"})
    @Transactional
    public Map<String, Object> deleteGoal(@PathVariable String id) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        SavingsGoal goal = savingsGoalRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Goal not found."));
        if (!current.getId().equals(goal.getUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized.");
        }
        savingsGoalRepository.delete(goal);
        return Map.of("message", "Goal deleted");
    }

    @PostMapping("/calculate-return")
    public Map<String, Object> calculateReturn(@RequestBody Map<String, Object> body) {
        double expectedSalary = num(body.get("expectedSalary"), 80000);
        double childcareCostMonthly = num(body.get("childcareCostMonthly"), 1200);
        double commuteCostMonthly = num(body.get("commuteCostMonthly"), 250);
        double taxRatePercent = num(body.get("taxRatePercent"), 22);
        double workHoursPerWeek = num(body.get("workHoursPerWeek"), 40);

        double monthlyGross = expectedSalary / 12.0;
        double monthlyTaxes = monthlyGross * (taxRatePercent / 100.0);
        double monthlyNetTakeHome = monthlyGross - monthlyTaxes - childcareCostMonthly - commuteCostMonthly;
        double annualNetTakeHome = monthlyNetTakeHome * 12.0;
        double effectiveHourlyRate = workHoursPerWeek > 0 ? monthlyNetTakeHome / (workHoursPerWeek * 4.33) : 0.0;

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("monthlyGross", Math.round(monthlyGross));
        result.put("monthlyTaxes", Math.round(monthlyTaxes));
        result.put("monthlyChildcare", Math.round(childcareCostMonthly));
        result.put("monthlyCommute", Math.round(commuteCostMonthly));
        result.put("monthlyNetTakeHome", Math.round(monthlyNetTakeHome));
        result.put("annualNetTakeHome", Math.round(annualNetTakeHome));
        result.put("effectiveHourlyRate", Math.round(effectiveHourlyRate * 100.0) / 100.0);
        result.put("recommendation", monthlyNetTakeHome > 0
                ? "Net positive return! Returning adds $" + Math.round(monthlyNetTakeHome) + "/mo net household value plus career equity."
                : "Consider hybrid/remote roles or subsidized childcare programs to reduce transition costs.");
        return result;
    }

    private double num(Object val, double fallback) {
        return val instanceof Number n ? n.doubleValue() : fallback;
    }
}

