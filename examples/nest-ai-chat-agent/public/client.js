const element = identifier => document.getElementById(identifier);
let sessionId;
let cancellation;
function status(text) { element('status').textContent = text; }
async function* events(body) {
  const reader = body.getReader(); const decoder = new TextDecoder(); let buffered = '';
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      buffered += decoder.decode(result.value, { stream: true }); buffered = buffered.replace(/\r\n/g, '\n');
      let boundary;
      while ((boundary = buffered.indexOf('\n\n')) >= 0) {
        const frame = buffered.slice(0, boundary); buffered = buffered.slice(boundary + 2);
        const lines = frame.split('\n'); const type = lines.find(line => line.startsWith('event:'))?.slice(6).trim() ?? 'message';
        const data = lines.filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
        if (data) yield { type, data: JSON.parse(data) };
      }
    }
  } finally { reader.releaseLock(); }
}
async function request(kind) {
  cancellation?.abort(); cancellation = new AbortController();
  element('answer').textContent = ''; element('trace').textContent = ''; status('请求中');
  const message = element('message').value;
  try {
    const response = await fetch(`/api/${kind}`, {
      method: 'POST', signal: cancellation.signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${element('token').value}` },
      body: JSON.stringify(kind === 'chat' ? { message, ...(sessionId ? { sessionId } : {}) } : { question: message }),
    });
    if (!response.ok) throw new Error((await response.json()).error?.message ?? `HTTP ${response.status}`);
    if (kind === 'agent') { const result = (await response.json()).data; element('answer').textContent = result.answer ?? result.error?.message; element('trace').textContent = JSON.stringify(result.trace, null, 2); status(result.status); return; }
    let completed = false;
    for await (const event of events(response.body)) {
      element('trace').textContent += JSON.stringify(event) + '\n';
      if (event.type === 'meta') { sessionId = event.data.sessionId; status(`生成中：${event.data.provider}`); }
      if (event.type === 'delta') element('answer').textContent += event.data.text;
      if (event.type === 'error') throw new Error(event.data.message);
      if (event.type === 'done') { completed = true; status('完成'); }
    }
    if (!completed) throw new Error('流提前结束，答案未完成');
  } catch (error) { status(error.name === 'AbortError' ? '已取消；未完成答案不写入历史' : error.message); }
}
element('chat').onclick = () => request('chat');
element('agent').onclick = () => request('agent');
element('stop').onclick = () => cancellation?.abort();
element('new').onclick = () => { cancellation?.abort(); sessionId = undefined; status('已新建会话'); };
