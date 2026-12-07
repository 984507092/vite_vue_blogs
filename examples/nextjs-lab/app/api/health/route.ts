export function GET() { return Response.json({ status: 'ok', runtime: 'nodejs', version: 'nextjs-lab-1' }, { headers: { 'cache-control': 'no-store' } }); }
