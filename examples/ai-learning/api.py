import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json

from kb import DATA_DIR, answer_question


class KnowledgeHandler(BaseHTTPRequestHandler):
    data_directory = DATA_DIR
    live = False

    def send_json(self, status, payload):
        encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def do_GET(self):
        if self.path == "/health":
            self.send_json(200, {"status": "ok", "mode": "live" if self.live else "offline"})
        else:
            self.send_json(404, {"error": "not_found"})

    def do_POST(self):
        if self.path != "/ask":
            self.send_json(404, {"error": "not_found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_json(400, {"error": "invalid_content_length"})
            return
        if not 0 < length <= 16_384:
            self.send_json(413, {"error": "request_body_must_be_1_to_16384_bytes"})
            return
        if self.headers.get_content_type() != "application/json":
            self.send_json(415, {"error": "application_json_required"})
            return
        try:
            payload = json.loads(self.rfile.read(length))
            if not isinstance(payload, dict) or set(payload) != {"question"}:
                raise ValueError("请求必须且只能包含 question 字段")
            result = answer_question(payload["question"], self.data_directory, self.live)
            self.send_json(200, result)
        except (ValueError, UnicodeDecodeError) as error:
            self.send_json(400, {"error": str(error)})
        except RuntimeError:
            self.send_json(503, {"error": "model_unavailable"})

    def log_message(self, format, *arguments):
        return


def main():
    parser = argparse.ArgumentParser(description="仅供本机学习的 HTTP 问答接口")
    parser.add_argument("--port", type=int, default=8766)
    parser.add_argument("--live", action="store_true")
    arguments = parser.parse_args()
    KnowledgeHandler.live = arguments.live
    server = ThreadingHTTPServer(("127.0.0.1", arguments.port), KnowledgeHandler)
    print(f"Listening on http://127.0.0.1:{server.server_port}; mode={'live' if arguments.live else 'offline'}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
