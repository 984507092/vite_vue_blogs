import { notesApi } from '../../../src/lib/server';
export const runtime = 'nodejs';
export async function GET(request: Request) { return notesApi.list(request); }
export async function POST(request: Request) { return notesApi.create(request); }
