"""Reusable LangGraph agent: agent node <-> tool node loop with per-user persistent memory.

Safety model
- Tools are READ-ONLY over the context Spring sends (already scoped to the authenticated user).
- Anything that would change user data is emitted as a *proposal*. The user approves it in the UI,
  and the client saves it through the normal authenticated Spring API. Agents never write directly.
"""
from __future__ import annotations

import re

import json
from dataclasses import dataclass, field
from typing import Annotated, Any, Callable, Dict, List, Optional, TypedDict

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage, ToolMessage
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages

from app.agents.llm import clean_reply, get_checkpointer, get_llm

MAX_TOOL_ROUNDS = 5
HISTORY_WINDOW = 16  # messages sent to the model per turn (keeps token use low)


class AgentState(TypedDict, total=False):
    messages: Annotated[List[BaseMessage], add_messages]
    context: Dict[str, Any]
    proposals: List[Dict[str, Any]]
    tools_used: List[str]
    rounds: int


@dataclass
class Tool:
    name: str
    description: str
    parameters: Dict[str, Any]
    run: Callable[[Dict[str, Any], Dict[str, Any]], Any]  # (context, args) -> result
    is_proposal: bool = False

    def schema(self) -> Dict[str, Any]:
        return {"type": "function", "function": {
            "name": self.name, "description": self.description, "parameters": self.parameters}}


@dataclass
class AgentSpec:
    name: str
    system_prompt: Callable[[Dict[str, Any]], str]
    tools: List[Tool] = field(default_factory=list)
    # optional deterministic check run BEFORE any model call: (message) -> {"reply": ...} to stop, or None
    precheck: Optional[Callable[[str], Optional[Dict[str, Any]]]] = None
    # optional fixed text added in code after the model's reply: (reply, tools_used, proposals) -> reply
    postprocess: Optional[Callable[[str, List[str], List[Dict[str, Any]]], str]] = None
    # optional: how a stored user message is shown in history (e.g. hide extracted report JSON)
    display_user: Callable[[str], str] | None = None


def _window(messages: List[BaseMessage]) -> List[BaseMessage]:
    """Last N messages, starting at a HumanMessage so tool-call pairs are never split.
    Empty assistant turns (a failed answer) are left out: they confuse the next answer."""
    messages = [m for m in messages
                if not (isinstance(m, AIMessage) and not clean_reply(m.content) and not m.tool_calls)]
    recent = messages[-HISTORY_WINDOW:]
    for i, m in enumerate(recent):
        if isinstance(m, HumanMessage):
            return recent[i:]
    return recent


import re as _re
import time as _time

_TRANSIENT = _re.compile(r"\b(429|500|502|503|504)\b|timed? ?out|temporarily|connection (reset|aborted)", _re.I)
RETRY_DELAYS = (1.0, 2.5)
# Text of the approval button the app shows for each kind of suggestion.
BUTTON_LABELS = {"propose_appointment": "Book appointment", "propose_reminder": "Add reminder",
                 "propose_weekly_checkin": "Add reminder", "propose_career_plan": "Save to Passport",
                 "propose_medicine_schedule": "Save medicine", "propose_learning_path": "Start learning path"}   # seconds; 3 attempts in total


def invoke_with_retry(llm, msgs, delays=RETRY_DELAYS):
    """Retry transient NVIDIA API failures (rate limit / gateway / timeout). Other errors fail immediately."""
    for attempt in range(len(delays) + 1):
        try:
            return llm.invoke(msgs)
        except Exception as exc:  # noqa: BLE001 - provider SDKs raise many types
            if attempt >= len(delays) or not _TRANSIENT.search(str(exc)):
                raise
            _time.sleep(delays[attempt])


def build_graph(spec: AgentSpec):
    tools = {t.name: t for t in spec.tools}

    def agent_node(state: AgentState):
        llm = get_llm().bind_tools([t.schema() for t in spec.tools]) if spec.tools else get_llm()
        msgs = [SystemMessage(content=spec.system_prompt(state.get("context") or {}))] + _window(state["messages"])
        out = invoke_with_retry(llm, msgs)
        if not clean_reply(getattr(out, "content", "")) and not getattr(out, "tool_calls", None):
            out = invoke_with_retry(llm, msgs)   # models occasionally return an empty message; one retry
        return {"messages": [out], "rounds": state.get("rounds", 0) + 1}

    def tool_node(state: AgentState):
        last: AIMessage = state["messages"][-1]
        ctx = state.get("context") or {}
        proposals = list(state.get("proposals") or [])
        used = list(state.get("tools_used") or [])
        out = []
        for call in last.tool_calls:
            tool = tools.get(call["name"])
            try:
                if tool is None:
                    raise ValueError(f"Unknown tool {call['name']}")
                result = tool.run(ctx, call.get("args") or {})
                if tool.is_proposal:
                    proposals.append({**(result or {}), "type": tool.name})  # tool name always wins
                    result = {"status": "shown_to_user_for_approval",
                              "note": "Not saved yet. Tell the user to review and press Save if they agree."}
                used.append(call["name"])
            except Exception as exc:  # tool errors go back to the model, not to the user as a crash
                result = {"error": str(exc)}
            out.append(ToolMessage(content=json.dumps(result, default=str)[:6000], tool_call_id=call["id"]))
        return {"messages": out, "proposals": proposals, "tools_used": used}

    def route(state: AgentState):
        last = state["messages"][-1]
        if isinstance(last, AIMessage) and last.tool_calls and state.get("rounds", 0) <= MAX_TOOL_ROUNDS:
            return "tools"
        return END

    g = StateGraph(AgentState)
    g.add_node("agent", agent_node)
    g.add_node("tools", tool_node)
    g.add_edge(START, "agent")
    g.add_conditional_edges("agent", route, {"tools": "tools", END: END})
    g.add_edge("tools", "agent")
    return g.compile(checkpointer=get_checkpointer())


class AgentRunner:
    def __init__(self, spec: AgentSpec):
        self.spec = spec
        self._graph = None

    @property
    def graph(self):
        if self._graph is None:
            self._graph = build_graph(self.spec)
        return self._graph

    def thread_id(self, user_id: str) -> str:
        return f"{self.spec.name}:{user_id}"

    def _input(self, user_id: str, message: str, context: Dict[str, Any]):
        cfg = {"configurable": {"thread_id": self.thread_id(user_id)}, "recursion_limit": 2 * MAX_TOOL_ROUNDS + 4}
        inp = {"messages": [HumanMessage(content=message)], "context": {**(context or {}), "userId": user_id},
               "proposals": [], "tools_used": [], "rounds": 0}
        return inp, cfg

    def _final(self, state: Dict[str, Any]) -> Dict[str, Any]:
        last = state["messages"][-1]
        reply = clean_reply(getattr(last, "content", ""))
        proposals = state.get("proposals") or []
        if not reply and proposals:   # the suggestion was made; write the reply in code instead of failing
            names = ", ".join(str(p.get("title") or "your plan") for p in proposals[:3])
            reply = f"I have prepared this for you to review: {names}."
        if not reply:
            reply = "I gathered your information but couldn't finish the answer. Please ask again in a shorter way."
        if proposals and not re.search(r"\b(press|tap|approve|review)\b", reply, re.IGNORECASE):
            reply += "\n\nNothing is saved until you press the button below."
        # Name the real button: models often say "press Save" even when the button says "Book appointment".
        labels = {BUTTON_LABELS.get(str(p.get("type"))) for p in proposals} - {None}
        if len(labels) == 1:
            label = labels.pop()
            reply = re.sub(r"\b(press|tap|click)\s+(\*{0,2})[\"“]?Save[\"”]?(\*{0,2})", rf"\1 \2{label}\3", reply, flags=re.IGNORECASE)
        tools_used = sorted(set(state.get("tools_used") or []))
        if self.spec.postprocess:
            reply = self.spec.postprocess(reply, tools_used, proposals)
        return {"reply": reply, "proposals": proposals, "toolsUsed": tools_used}

    def _precheck(self, user_id: str, message: str) -> Optional[Dict[str, Any]]:
        """Safety rules first: on a match the model is never called and the fixed answer is returned."""
        if not self.spec.precheck:
            return None
        hit = self.spec.precheck(message)
        if not hit:
            return None
        try:
            remember(self, user_id, message, hit["reply"])
        except Exception:  # memory is a convenience; the safety answer must still be returned
            pass
        return {"reply": hit["reply"], "proposals": [], "toolsUsed": ["safety_check"], "urgency": hit.get("urgency")}

    def chat(self, user_id: str, message: str, context: Dict[str, Any]) -> Dict[str, Any]:
        stop = self._precheck(user_id, message)
        if stop:
            return stop
        inp, cfg = self._input(user_id, message, context)
        return self._final(self.graph.invoke(inp, cfg))

    def stream(self, user_id: str, message: str, context: Dict[str, Any]):
        """Same run as chat(), but yields live progress events for the UI:
        {"type":"step","id","tool","status":"start"|"done"|"error"}  then  {"type":"final", ...chat payload}."""
        stop = self._precheck(user_id, message)
        if stop:
            yield {"type": "final", **stop}
            return
        inp, cfg = self._input(user_id, message, context)
        pending: Dict[str, str] = {}
        yield {"type": "step", "id": "think", "tool": "_thinking", "status": "start"}
        for update in self.graph.stream(inp, cfg, stream_mode="updates"):
            for node, data in (update or {}).items():
                msgs = (data or {}).get("messages") or []
                if node == "agent":
                    yield {"type": "step", "id": "think", "tool": "_thinking", "status": "done"}
                    for m in msgs:
                        for call in getattr(m, "tool_calls", None) or []:
                            pending[call["id"]] = call["name"]
                            yield {"type": "step", "id": call["id"], "tool": call["name"], "status": "start"}
                elif node == "tools":
                    for m in msgs:
                        if isinstance(m, ToolMessage):
                            failed = '"error"' in str(m.content)[:200]
                            yield {"type": "step", "id": m.tool_call_id, "tool": pending.pop(m.tool_call_id, "tool"),
                                   "status": "error" if failed else "done"}
                    # model now reads the tool results and writes the answer
                    yield {"type": "step", "id": "think", "tool": "_thinking", "status": "start"}
        yield {"type": "final", **self._final(self.graph.get_state(cfg).values)}

    def history(self, user_id: str) -> List[Dict[str, str]]:
        snap = self.graph.get_state({"configurable": {"thread_id": self.thread_id(user_id)}})
        msgs = (snap.values or {}).get("messages", []) if snap else []
        out = []
        for m in msgs:
            if isinstance(m, HumanMessage):
                text = str(m.content)
                out.append({"role": "user", "content": self.spec.display_user(text) if self.spec.display_user else text})
            elif isinstance(m, AIMessage) and not m.tool_calls:
                text = clean_reply(m.content)
                if text:
                    out.append({"role": "assistant", "content": text})
        return out[-40:]

    def reset(self, user_id: str) -> None:
        get_checkpointer().delete_thread(self.thread_id(user_id))


def remember(runner: "AgentRunner", user_id: str, user_text: str, ai_text: str) -> None:
    """Store a pipeline result in the agent's chat memory, so follow-up questions can use it."""
    cfg = {"configurable": {"thread_id": runner.thread_id(user_id)}}
    runner.graph.update_state(cfg, {"messages": [HumanMessage(content=user_text), AIMessage(content=ai_text)]}, as_node="agent")
