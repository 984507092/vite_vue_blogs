import argparse
import hashlib
import json
import re
import sqlite3
from dataclasses import dataclass
from contextlib import closing


DOCUMENTS = {
    'tools': {'title': '工具权限', 'text': '工具调用必须由宿主校验参数、主体权限和资源范围。'},
    'memory': {'title': '记忆恢复', 'text': '短期任务状态使用检查点恢复；长期事实需要来源、租户与失效规则。'},
}


class Budget:
    def __init__(self, steps=6, calls=4):
        self.steps = steps
        self.calls = calls

    def take_step(self):
        if self.steps <= 0:
            raise RuntimeError('step_budget_exceeded')
        self.steps -= 1

    def take_call(self):
        if self.calls <= 0:
            raise RuntimeError('tool_budget_exceeded')
        self.calls -= 1


class ConflictError(RuntimeError):
    pass


class Harness:
    def __init__(self):
        self.read_ids = set()

    def call(self, name, arguments):
        if not isinstance(arguments, dict):
            raise ValueError('arguments must be an object')
        if name == 'search':
            if set(arguments) != {'query'} or not isinstance(arguments['query'], str):
                raise ValueError('search requires one string query')
            query = arguments['query'].strip()
            if not query or len(query) > 200:
                raise ValueError('query length invalid')
            return [
                {'id': document_id, 'title': document['title']}
                for document_id, document in DOCUMENTS.items()
                if query in document['title'] or query in document['text']
            ]
        if name == 'read':
            if set(arguments) != {'document_id'}:
                raise ValueError('read requires one document_id')
            document_id = arguments['document_id']
            if not isinstance(document_id, str) or document_id not in DOCUMENTS:
                raise ValueError('document not allowed')
            self.read_ids.add(document_id)
            return {'id': document_id, **DOCUMENTS[document_id]}
        raise ValueError('tool not allowed')

    def validate_answer(self, answer):
        citations = set(re.findall(r'\[([a-z]+)\]', answer))
        if not citations or not citations <= self.read_ids:
            raise ValueError('answer cites unread or missing evidence')


class Store:
    def __init__(self, filename):
        self.filename = filename
        with closing(sqlite3.connect(filename)) as connection, connection:
            connection.execute('CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, state TEXT NOT NULL)')

    def save(self, task_id, expected_revision, state):
        serialized = json.dumps(state, ensure_ascii=False)
        with closing(sqlite3.connect(self.filename)) as connection, connection:
            connection.execute('BEGIN IMMEDIATE')
            row = connection.execute('SELECT revision FROM tasks WHERE id=?', (task_id,)).fetchone()
            revision = row[0] if row else 0
            if revision != expected_revision:
                raise ConflictError('stale revision')
            next_revision = revision + 1
            connection.execute('INSERT INTO tasks VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision, state=excluded.state', (task_id, next_revision, serialized))
            return next_revision

    def load(self, task_id):
        with closing(sqlite3.connect(self.filename)) as connection:
            row = connection.execute('SELECT revision, state FROM tasks WHERE id=?', (task_id,)).fetchone()
        return (row[0], json.loads(row[1])) if row else (0, None)


def make_preview(user, content):
    digest = hashlib.sha256(content.encode('utf8')).hexdigest()
    return {'user': user, 'digest': digest, 'operation': 'export_report'}


def approve(preview, user, content):
    return preview == make_preview(user, content)


@dataclass
class ScriptedModel:
    question: str

    def choose(self, results):
        if not results:
            return {'tool': 'search', 'arguments': {'query': self.question}}
        if results[-1]['name'] == 'search':
            hits = results[-1]['value']
            if not hits:
                return {'final': '未找到可用来源。', 'status': 'no_evidence'}
            return {'tool': 'read', 'arguments': {'document_id': hits[0]['id']}}
        document = results[-1]['value']
        return {'final': f"{document['text']} [{document['id']}]", 'status': 'done'}


def run_agent(question, max_steps=6):
    harness = Harness()
    model = ScriptedModel(question)
    budget = Budget(steps=max_steps, calls=4)
    results = []
    events = []
    while True:
        try:
            budget.take_step()
            decision = model.choose(results)
            if 'final' in decision:
                if decision['status'] == 'done':
                    harness.validate_answer(decision['final'])
                events.append({'kind': 'final', 'status': decision['status']})
                return {'status': decision['status'], 'answer': decision['final'], 'read_ids': sorted(harness.read_ids), 'events': events}
            budget.take_call()
            value = harness.call(decision['tool'], decision['arguments'])
            results.append({'name': decision['tool'], 'value': value})
            events.append({'kind': 'tool', 'name': decision['tool']})
        except RuntimeError:
            return {'status': 'budget_exceeded', 'answer': '', 'read_ids': sorted(harness.read_ids), 'events': events}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('question', nargs='?', default='工具权限')
    parser.add_argument('--max-steps', type=int, default=6)
    arguments = parser.parse_args()
    print(json.dumps(run_agent(arguments.question, arguments.max_steps), ensure_ascii=False, indent=2))
