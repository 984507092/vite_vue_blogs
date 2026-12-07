import { notesApi } from '../../../../src/lib/server';
export const runtime = 'nodejs';
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) { return notesApi.get(request, (await context.params).id); }
export async function PUT(request: Request, context: Context) { return notesApi.update(request, (await context.params).id); }
export async function DELETE(request: Request, context: Context) { return notesApi.remove(request, (await context.params).id); }
