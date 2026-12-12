'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { checkAndNotify, sendProgressNow } from '@/lib/progress/notify';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { isSuperAdminEmail } from '@/lib/auth/adminEmails';
import { CURRENT_COHORT, MODULE_CODES, NOTE_MAX, NOTE_MIN, UNIT_IDS, type CohortPath } from '@/app/components/marfa/cohortConfig';

const PATHS: CohortPath[] = ['full', 'unit', 'guest'];

async function requireUser(back: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect(`/login?redirect=${back}`);
    return { supabase, user };
}

function text(v: FormDataEntryValue | null, max: number): string {
    return String(v ?? '').trim().slice(0, max);
}

/** Join (or change path in) the current cohort. Writes only the member's own row (RLS). */
export async function joinCohort(formData: FormData) {
    const { supabase, user } = await requireUser('/meetings/join');
    const path = String(formData.get('path') ?? '') as CohortPath;
    const unitId = Number(formData.get('unit_id'));
    if (!PATHS.includes(path)) redirect('/meetings/join?error=path');
    if (path === 'unit' && !UNIT_IDS.has(unitId)) redirect('/meetings/join?error=unit');

    const { error } = await supabase.from('cohort_members').upsert(
        {
            profile_id: user.id,
            cohort: CURRENT_COHORT.key,
            path,
            unit_id: path === 'unit' ? unitId : null,
            field: text(formData.get('field'), 200) || null,
            goal: text(formData.get('goal'), 500) || null,
        },
        { onConflict: 'profile_id,cohort' },
    );
    if (error) redirect('/meetings/join?error=save');
    revalidatePath('/meetings/passport');
    redirect('/meetings/passport?joined=1');
}

/** Mark / unmark a podcast episode as heard (self-declared stamp). */
export async function toggleListen(formData: FormData) {
    const { supabase, user } = await requireUser('/meetings/passport');
    const code = String(formData.get('episode_code') ?? '');
    if (!MODULE_CODES.has(code)) return;
    if (formData.get('listened') === '1') {
        await supabase.from('episode_listens').delete().eq('profile_id', user.id).eq('episode_code', code);
    } else {
        await supabase.from('episode_listens').upsert({ profile_id: user.id, episode_code: code }, { onConflict: 'profile_id,episode_code' });
        after(() => checkAndNotify(user.id).catch(() => {}));
    }
    revalidatePath('/meetings/passport');
}

/** Submit or edit the member's decision note for one unit. */
export async function saveDecisionNote(formData: FormData) {
    const unitId = Number(formData.get('unit_id'));
    const back = `/meetings/passport?unit=${unitId}`;
    const { supabase, user } = await requireUser('/meetings/passport');
    if (!UNIT_IDS.has(unitId)) redirect('/meetings/passport');
    const body = String(formData.get('body') ?? '').trim();
    if (body.length < NOTE_MIN || body.length > NOTE_MAX) redirect(`${back}&error=length#unit-${unitId}`);

    const { data: existing } = await supabase
        .from('unit_decision_notes').select('id').eq('profile_id', user.id).eq('unit_id', unitId).maybeSingle();
    const { error } = existing
        ? await supabase.from('unit_decision_notes').update({ body, updated_at: new Date().toISOString() }).eq('id', existing.id)
        : await supabase.from('unit_decision_notes').insert({ profile_id: user.id, unit_id: unitId, body });
    if (error) redirect(`${back}&error=save#unit-${unitId}`);
    after(() => checkAndNotify(user.id).catch(() => {}));
    revalidatePath('/meetings/passport');
    redirect(`${back}&saved=1#unit-${unitId}`);
}

/** Presenter comment on a decision note (super admins only; written with the service role). */
export async function commentOnNote(formData: FormData) {
    const { user } = await requireUser('/admin/passport');
    if (!isSuperAdminEmail(user.email)) redirect('/');
    const id = String(formData.get('note_id') ?? '');
    const comment = text(formData.get('comment'), 2000);
    if (!/^[0-9a-f-]{36}$/.test(id)) redirect('/admin/passport');
    await createServiceClient()
        .from('unit_decision_notes')
        .update({ presenter_comment: comment || null, commented_at: comment ? new Date().toISOString() : null })
        .eq('id', id);
    revalidatePath('/admin/passport');
}

/** Admin: email a member their current «رسالة إنجاز» now. */
export async function sendLetterNow(formData: FormData) {
    const { user } = await requireUser('/admin/passport');
    if (!isSuperAdminEmail(user.email)) redirect('/');
    const id = String(formData.get('profile_id') ?? '');
    if (!/^[0-9a-f-]{36}$/.test(id)) redirect('/admin/passport');
    const result = await sendProgressNow(id);
    redirect(`/admin/passport?letter=${encodeURIComponent(result)}`);
}
