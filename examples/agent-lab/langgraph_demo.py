from typing import TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt


class ResearchState(TypedDict):
    query: str
    evidence: list[str]
    answer: str


def make_research_graph():
    def search(state):
        return {"evidence": ["doc-1"] if state["query"] == "tools" else []}

    def route(state):
        return "answer" if state["evidence"] else "stop"

    def answer(state):
        return {"answer": "Host validates tool permissions. [doc-1]"}

    builder = StateGraph(ResearchState)
    builder.add_node("search", search)
    builder.add_node("answer", answer)
    builder.add_edge(START, "search")
    builder.add_conditional_edges("search", route, {"answer": "answer", "stop": END})
    builder.add_edge("answer", END)
    return builder.compile(checkpointer=InMemorySaver())


class ApprovalState(TypedDict):
    content: str
    approved: bool
    published: bool


def make_approval_graph():
    def approval(state):
        decision = interrupt({"operation": "publish_local_preview", "content": state["content"]})
        if not isinstance(decision, dict) or type(decision.get("approved")) is not bool:
            raise ValueError("invalid_approval")
        return {"approved": decision["approved"]}

    def publish(state):
        if not state["approved"]:
            raise PermissionError("not_approved")
        return {"published": True}

    builder = StateGraph(ApprovalState)
    builder.add_node("approval", approval)
    builder.add_node("publish", publish)
    builder.add_edge(START, "approval")
    builder.add_conditional_edges("approval", lambda state: "publish" if state["approved"] else "stop", {"publish": "publish", "stop": END})
    builder.add_edge("publish", END)
    return builder.compile(checkpointer=InMemorySaver())


if __name__ == "__main__":
    graph = make_research_graph()
    config = {"configurable": {"thread_id": "demo-research"}}
    result = graph.invoke({"query": "tools", "evidence": [], "answer": ""}, config)
    print(result["answer"])
    print(graph.get_state(config).values["evidence"])
    approval_graph = make_approval_graph()
    approval_config = {"configurable": {"thread_id": "demo-approval"}}
    paused = approval_graph.invoke({"content": "Local preview", "approved": False, "published": False}, approval_config)
    print(bool(paused.get("__interrupt__")))
    resumed = approval_graph.invoke(Command(resume={"approved": False}), approval_config)
    print(resumed["published"])
