"""Finance planning agent (single file). NOT CONNECTED to the app: kept as code so it can be reconnected later.

LangGraph pipeline:  validate -> calculate -> advise -> compose
- validate : checks the input JSON (the user's own budget, goals and optional return-to-work numbers).
- calculate: every number is computed in code (surplus, savings rate, goal feasibility, net gain from returning
             to work). Missing values are reported as missing, never assumed.
- advise   : NVIDIA turns the computed JSON into JSON advice (no new numbers allowed; validated in code).
- compose  : reply text is built in code. Guidance only, not regulated financial, tax or investment advice.

Use from Python:   from app.agents.finance_agent import analyze_finances; analyze_finances(data_dict)
Use from a shell:  python -m app.agents.finance_agent input.json          (needs NVIDIA_API_KEY in .env)
Reconnect later:   add an endpoint in app/routers/agents.py that calls analyze_finances() and a Spring route that
                   sends the user's budget/goals (see FinanceController) as the input JSON.

Input JSON:
{"situation": "PREGNANT", "today": "2026-12-02",
 "budget": {"income": 60000, "otherIncome": 0, "expenses": {"housing": 15000, "childcare": 0, ...}},
 "goals": [{"title": "Delivery fund", "target": 50000, "saved": 10000, "targetDate": "2027-04-30"}],
 "returnToWork": {"monthlySalary": 70000, "taxPercent": 10, "childcareMonthly": 12000, "commuteMonthly": 3000},
 "schemes": [{"name": "PMMVY", "benefit": "Rs 5,000"}]}
"""
from __future__ import annotations

import json
import sys
from datetime import date
from typing import Any, Dict, List, Optional, TypedDict

from langgraph.graph import END, START, StateGraph

ADVICE_PROMPT = """You help a woman plan her household money. Use ONLY the computed JSON below. Return JSON only:
{"summary": string (2 sentences), "tips": [string] (max 4 practical budgeting tips tied to her numbers),
 "goalNotes": [{"title": string, "note": string}] (one per goal), "schemeNote": string|null}
Do not create, change or estimate any numbers; refer only to numbers present in the JSON. No investment, tax or loan advice."""


class FinanceInputError(ValueError):
    pass


class State(TypedDict, total=False):
    data: Dict[str, Any]
    clean: Dict[str, Any]
    numbers: Dict[str, Any]
    advice: Dict[str, Any]
    reply: str


def _num(v: Any, field: str, required: bool = False) -> Optional[float]:
    if v is None or v == "":
        if required:
            raise FinanceInputError(f"{field} is required")
        return None
    try:
        x = float(v)
    except (TypeError, ValueError):
        raise FinanceInputError(f"{field} must be a number")
    if x < 0:
        raise FinanceInputError(f"{field} cannot be negative")
    return x


def _months_until(target: str, today: date) -> Optional[int]:
    try:
        t = date.fromisoformat(str(target)[:10])
    except ValueError:
        return None
    m = (t.year - today.year) * 12 + (t.month - today.month)
    return m if m > 0 else None


def validate(state: State) -> State:
    d = state.get("data") or {}
    b = d.get("budget") or {}
    expenses = {str(k)[:40]: _num(v, f"expense {k}") for k, v in (b.get("expenses") or {}).items()}
    clean = {
        "situation": str(d.get("situation") or "")[:40] or None,
        "today": str(d.get("today") or date.today().isoformat())[:10],
        "income": _num(b.get("income"), "income"),
        "otherIncome": _num(b.get("otherIncome"), "otherIncome") or 0.0,
        "expenses": {k: v for k, v in expenses.items() if v is not None},
        "goals": [{"title": str(g.get("title") or "Goal")[:80], "target": _num(g.get("target"), "goal target", True),
                   "saved": _num(g.get("saved"), "goal saved") or 0.0, "targetDate": g.get("targetDate")}
                  for g in (d.get("goals") or [])[:10] if isinstance(g, dict)],
        "returnToWork": d.get("returnToWork") if isinstance(d.get("returnToWork"), dict) else None,
        "schemes": [{"name": str(s.get("name"))[:120], "benefit": str(s.get("benefit") or "")[:120]}
                    for s in (d.get("schemes") or [])[:5] if isinstance(s, dict) and s.get("name")],
    }
    if clean["income"] is None and not clean["goals"] and not clean["returnToWork"]:
        raise FinanceInputError("Add your monthly income, a savings goal or return-to-work numbers to get a plan")
    return {"clean": clean}


def calculate(state: State) -> State:
    c = state["clean"]
    today = date.fromisoformat(c["today"])
    out: Dict[str, Any] = {"missing": []}
    if c["income"] is None:
        out["missing"].append("monthly income")
        surplus = None
    else:
        income = c["income"] + c["otherIncome"]
        spend = sum(c["expenses"].values())
        surplus = round(income - spend)
        out["budget"] = {"monthlyIncome": round(income), "monthlyExpenses": round(spend), "monthlySurplus": surplus,
                         "savingsRatePercent": round(surplus / income * 100) if income else 0,
                         "largestExpense": max(c["expenses"], key=c["expenses"].get) if c["expenses"] else None}
    goals = []
    for g in c["goals"]:
        left = max(0.0, g["target"] - g["saved"])
        months = _months_until(g["targetDate"], today) if g.get("targetDate") else None
        per_month = round(left / months) if months else None
        goals.append({"title": g["title"], "remaining": round(left), "monthsLeft": months, "perMonthNeeded": per_month,
                      "onTrack": None if per_month is None or surplus is None else surplus >= per_month})
        if g.get("targetDate") and months is None:
            out["missing"].append(f"a future date for '{g['title']}'")
    out["goals"] = goals
    r = c["returnToWork"]
    if r:
        salary = _num(r.get("monthlySalary"), "monthlySalary")
        tax = _num(r.get("taxPercent"), "taxPercent")
        child = _num(r.get("childcareMonthly"), "childcareMonthly")
        commute = _num(r.get("commuteMonthly"), "commuteMonthly")
        if None in (salary, tax, child, commute):
            out["missing"].append("all four return-to-work values (salary, tax %, childcare, commute)")
        else:
            net = salary - salary * tax / 100 - child - commute
            out["returnToWork"] = {"monthlyNetGain": round(net), "paysOff": net > 0}
    out["schemes"] = c["schemes"]
    return {"numbers": out}


def advise(state: State) -> State:
    from app.agents import report_extract as rx
    from app.config import settings
    a = rx.ask_model(f"{ADVICE_PROMPT}\n\nJSON:\n{json.dumps(state['numbers'])}")
    allowed = {str(v) for v in json.dumps(state["numbers"]).replace('"', " ").replace(",", " ").split()}

    def no_new_numbers(text: Any) -> str:  # drop sentences containing numbers not present in the computed JSON
        import re
        keep = []
        for s in re.split(r"(?<=[.!?])\s+", str(text or "")):
            nums = re.findall(r"\d[\d,]*(?:\.\d+)?", s)
            if all(n.replace(",", "") in allowed for n in nums):
                keep.append(s)
        return " ".join(keep).strip()

    return {"advice": {"summary": no_new_numbers(a.get("summary"))[:400],
                       "tips": [t for t in (no_new_numbers(x)[:200] for x in (a.get("tips") or [])[:4]) if t],
                       "goalNotes": [{"title": str(n.get("title"))[:80], "note": no_new_numbers(n.get("note"))[:200]}
                                     for n in (a.get("goalNotes") or []) if isinstance(n, dict) and n.get("title")][:10],
                       "schemeNote": no_new_numbers(a.get("schemeNote"))[:200] or None}}


def compose(state: State) -> State:
    n, a = state["numbers"], state.get("advice") or {}
    lines: List[str] = [a.get("summary") or "Here is your money plan."]
    if n.get("budget"):
        b = n["budget"]
        lines.append(f"\nIncome {b['monthlyIncome']}, expenses {b['monthlyExpenses']}, left each month {b['monthlySurplus']} "
                     f"({b['savingsRatePercent']}% saved).")
    for g in n.get("goals", []):
        if g["perMonthNeeded"] is None:
            lines.append(f"- **{g['title']}**: {g['remaining']} still to save (add a target date to plan monthly amounts).")
        else:
            status = "" if g["onTrack"] is None else (" On track." if g["onTrack"] else " More than you have left each month.")
            lines.append(f"- **{g['title']}**: save {g['perMonthNeeded']} a month for {g['monthsLeft']} months.{status}")
    if n.get("returnToWork"):
        r = n["returnToWork"]
        lines.append(f"\nReturning to work adds about {r['monthlyNetGain']} a month after tax, childcare and commute."
                     if r["paysOff"] else "\nAfter tax, childcare and commute, returning to work would not add money yet.")
    if a.get("tips"):
        lines += ["\n**Tips**"] + [f"- {t}" for t in a["tips"]]
    if a.get("schemeNote"):
        lines.append("\n" + a["schemeNote"])
    if n.get("missing"):
        lines.append("\nMissing for a fuller plan: " + "; ".join(n["missing"]) + ".")
    lines.append("\nGeneral budgeting guidance only, not financial, tax or investment advice.")
    return {"reply": "\n".join(lines)}


def _build():
    g = StateGraph(State)
    for name, fn in (("validate", validate), ("calculate", calculate), ("advise", advise), ("compose", compose)):
        g.add_node(name, fn)
    g.add_edge(START, "validate")
    g.add_edge("validate", "calculate")
    g.add_edge("calculate", "advise")
    g.add_edge("advise", "compose")
    g.add_edge("compose", END)
    return g.compile()


PIPELINE = _build()


def analyze_finances(data: Dict[str, Any]) -> Dict[str, Any]:
    s = PIPELINE.invoke({"data": data})
    return {"numbers": s["numbers"], "advice": s["advice"], "reply": s["reply"]}


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python -m app.agents.finance_agent input.json")
    with open(sys.argv[1], encoding="utf-8") as f:
        print(analyze_finances(json.load(f))["reply"])
