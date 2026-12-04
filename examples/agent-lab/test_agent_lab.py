import tempfile
import unittest
from pathlib import Path

from agent_lab import Budget, ConflictError, Harness, Store, approve, make_preview, run_agent


class AgentLabTests(unittest.TestCase):
    def test_budget_rejects_next_operation_before_execution(self):
        budget = Budget(steps=1, calls=1)
        budget.take_step()
        budget.take_call()
        with self.assertRaises(RuntimeError):
            budget.take_step()
        with self.assertRaises(RuntimeError):
            budget.take_call()

    def test_unknown_tool_and_invalid_arguments_are_rejected(self):
        harness = Harness()
        with self.assertRaises(ValueError):
            harness.call('shell', {'command': 'anything'})
        with self.assertRaises(ValueError):
            harness.call('search', {'query': 4})

    def test_agent_reads_evidence_before_citing_it(self):
        result = run_agent('工具权限')
        self.assertEqual(result['status'], 'done')
        self.assertIn('tools', result['read_ids'])
        self.assertIn('[tools]', result['answer'])
        self.assertEqual([event['kind'] for event in result['events']], ['tool', 'tool', 'final'])

    def test_zero_budget_never_calls_tool(self):
        result = run_agent('工具权限', max_steps=0)
        self.assertEqual(result['status'], 'budget_exceeded')
        self.assertEqual(result['events'], [])

    def test_missing_evidence_is_explicit(self):
        result = run_agent('不存在的主题')
        self.assertEqual(result['status'], 'no_evidence')
        self.assertEqual(result['read_ids'], [])

    def test_resume_rejects_stale_revision(self):
        with tempfile.TemporaryDirectory() as directory:
            store = Store(Path(directory) / 'state.db')
            self.assertEqual(store.save('task', 0, {'step': 1}), 1)
            self.assertEqual(store.save('task', 1, {'step': 2}), 2)
            with self.assertRaises(ConflictError):
                store.save('task', 1, {'step': 3})
            self.assertEqual(store.load('task'), (2, {'step': 2}))

    def test_preview_approval_is_bound_to_content_and_user(self):
        preview = make_preview('alice', 'report-v1')
        self.assertTrue(approve(preview, 'alice', 'report-v1'))
        self.assertFalse(approve(preview, 'bob', 'report-v1'))
        self.assertFalse(approve(preview, 'alice', 'report-v2'))

    def test_citation_cannot_reference_unread_document(self):
        harness = Harness()
        with self.assertRaises(ValueError):
            harness.validate_answer('结论 [memory]')
        harness.call('read', {'document_id': 'memory'})
        harness.validate_answer('结论 [memory]')


if __name__ == '__main__':
    unittest.main()
