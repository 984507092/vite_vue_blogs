'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { hasRepositoryCode } from '../src/core/repository.ts';
import { InputError, parseNoteInput, parseRevision, parseUser } from '../src/core/validation.ts';
import { appOrigin, clearSession, repository, requireUser, setSession, validLoginCode } from '../src/lib/server.ts';
export type FormState = { error: string };
async function verifyActionOrigin() {
  const incoming = await headers();
  const origin = incoming.get('origin');
  if (!origin || origin !== appOrigin()) throw new InputError('Same-origin action required', 403);
}
function readable(error: unknown) {
  if (error instanceof InputError || hasRepositoryCode(error, 'NOTE_CONFLICT') || hasRepositoryCode(error, 'NOTE_NOT_FOUND')) return error.message;
  console.error('note_action_failed', error instanceof Error ? error.name : 'unknown');
  return '操作暂时失败，请稍后重试';
}
function fields(form: FormData) {
  const rawTags = form.get('tags');
  return parseNoteInput({
    title: form.get('title'), body: form.get('body'),
    tags: typeof rawTags === 'string' ? rawTags.split(',').map(tag => tag.trim()).filter(Boolean) : [],
  });
}
export async function loginAction(previous: FormState, form: FormData): Promise<FormState> {
  try {
    await verifyActionOrigin();
    const user = parseUser(form.get('user'));
    const code = form.get('code');
    if (typeof code !== 'string' || code.length > 200 || !validLoginCode(code)) return { error: '用户或教学登录码不正确' };
    await setSession(user);
  } catch (error) { return { error: readable(error) }; }
  redirect('/notes');
}
export async function logoutAction() {
  await verifyActionOrigin();
  await clearSession();
  redirect('/login');
}
export async function createNoteAction(previous: FormState, form: FormData): Promise<FormState> {
  const owner = await requireUser();
  let id: string;
  try {
    await verifyActionOrigin();
    id = (await repository.create(owner, fields(form))).id;
  } catch (error) { return { error: readable(error) }; }
  revalidatePath('/notes');
  redirect('/notes/' + id);
}
export async function updateNoteAction(id: string, previous: FormState, form: FormData): Promise<FormState> {
  const owner = await requireUser();
  try {
    await verifyActionOrigin();
    await repository.update(owner, id, parseRevision(form.get('revision')), fields(form));
  } catch (error) { return { error: readable(error) }; }
  revalidatePath('/notes');
  revalidatePath('/notes/' + id);
  redirect('/notes/' + id);
}
export async function deleteNoteAction(previous: FormState, form: FormData): Promise<FormState> {
  const owner = await requireUser();
  try {
    await verifyActionOrigin();
    const id = form.get('id');
    if (typeof id !== 'string') throw new InputError('Missing note id');
    await repository.remove(owner, id, parseRevision(form.get('revision')));
  } catch (error) { return { error: readable(error) }; }
  revalidatePath('/notes');
  redirect('/notes');
}
