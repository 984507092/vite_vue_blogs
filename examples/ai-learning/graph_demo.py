import argparse
from typing import TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph

from kb import DATA_DIR, answer_question


class LearningState(TypedDict, total=False):
    question: str
    answer: str
    refused: bool
    reviewed: bool


def retrieve(state):
    result = answer_question(state["question"], DATA_DIR)
    return {"answer": result["answer"], "refused": result["refused"]}


def review(state):
    return {"reviewed": bool(state["answer"])}


def build_graph():
    builder = StateGraph(LearningState)
    builder.add_node("retrieve", retrieve)
    builder.add_node("review", review)
    builder.add_edge(START, "retrieve")
    builder.add_conditional_edges("retrieve", lambda state: "finish" if state["refused"] else "review", {"finish": END, "review": "review"})
    builder.add_edge("review", END)
    return builder.compile(checkpointer=InMemorySaver())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="无需模型密钥的可选 LangGraph 示例")
    parser.add_argument("question")
    arguments = parser.parse_args()
    graph = build_graph()
    print(graph.invoke({"question": arguments.question}, {"configurable": {"thread_id": "local-learning"}}))
