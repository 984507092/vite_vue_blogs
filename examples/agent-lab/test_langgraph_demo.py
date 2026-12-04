import unittest

from langgraph.types import Command

from langgraph_demo import make_approval_graph, make_research_graph


class LangGraphTests(unittest.TestCase):
    def test_conditional_route_reads_evidence(self):
        graph = make_research_graph()
        result = graph.invoke({"query": "tools", "evidence": [], "answer": ""}, {"configurable": {"thread_id": "normal"}})
        self.assertEqual(result["evidence"], ["doc-1"])
        self.assertIn("[doc-1]", result["answer"])

    def test_no_evidence_does_not_answer(self):
        graph = make_research_graph()
        result = graph.invoke({"query": "missing", "evidence": [], "answer": ""}, {"configurable": {"thread_id": "missing"}})
        self.assertEqual(result["answer"], "")

    def test_checkpoint_threads_are_isolated(self):
        graph = make_research_graph()
        first = {"configurable": {"thread_id": "first"}}
        second = {"configurable": {"thread_id": "second"}}
        graph.invoke({"query": "tools", "evidence": [], "answer": ""}, first)
        graph.invoke({"query": "missing", "evidence": [], "answer": ""}, second)
        self.assertEqual(graph.get_state(first).values["evidence"], ["doc-1"])
        self.assertEqual(graph.get_state(second).values["evidence"], [])

    def test_interrupt_stops_before_publish(self):
        graph = make_approval_graph()
        config = {"configurable": {"thread_id": "waiting"}}
        result = graph.invoke({"content": "draft", "approved": False, "published": False}, config)
        self.assertTrue(result.get("__interrupt__"))
        self.assertFalse(graph.get_state(config).values["published"])

    def test_rejection_never_publishes(self):
        graph = make_approval_graph()
        config = {"configurable": {"thread_id": "reject"}}
        graph.invoke({"content": "draft", "approved": False, "published": False}, config)
        result = graph.invoke(Command(resume={"approved": False}), config)
        self.assertFalse(result["published"])

    def test_explicit_approval_reaches_publish(self):
        graph = make_approval_graph()
        config = {"configurable": {"thread_id": "approve"}}
        graph.invoke({"content": "draft", "approved": False, "published": False}, config)
        result = graph.invoke(Command(resume={"approved": True}), config)
        self.assertTrue(result["published"])


if __name__ == "__main__":
    unittest.main()
