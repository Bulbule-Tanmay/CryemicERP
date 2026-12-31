-- Issued documents are read-only; cancellation is the only allowed change.
-- SECURITY INVOKER on purpose: current_user tells a direct API write apart from issue_document().
create or replace function public.guard_issued_documents()
returns trigger language plpgsql set search_path = public as $$
declare
  v_cancel_cols text[] := array['status','cancel_reason','cancelled_by','cancelled_at','updated_at'];
begin
  if current_user not in ('authenticated', 'anon') then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'New documents must be drafts'; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'Issued documents cannot be deleted'; end if;
    return old;
  end if;
  if old.status = 'draft' then
    if new.status <> 'draft' then raise exception 'Use issue_document to issue a document'; end if;
  elsif not (old.status = 'issued' and new.status = 'cancelled'
             and to_jsonb(new) - v_cancel_cols = to_jsonb(old) - v_cancel_cols) then
    raise exception 'Issued documents are locked; they can only be cancelled';
  end if;
  return new;
end $$;

create trigger trg_issued_documents_guard
  before insert or update or delete on public.issued_documents
  for each row execute function public.guard_issued_documents();

-- One active Leaving Certificate per student; issuing it marks the student as left.
create or replace function public.apply_leaving_certificate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.type = 'leaving_certificate' and old.status = 'draft' and new.status = 'issued' then
    perform 1 from students where id = new.student_id for update;
    if exists (select 1 from issued_documents
               where student_id = new.student_id and id <> new.id
                 and type = 'leaving_certificate' and status = 'issued') then
      raise exception 'This student already has a Leaving Certificate. Reprint it, or cancel it first.';
    end if;
    update students set status = 'left' where id = new.student_id;
  end if;
  return new;
end $$;

create trigger trg_issued_documents_leaving
  before update on public.issued_documents
  for each row execute function public.apply_leaving_certificate();

-- Audit: student edits and deletes, attendance changes, document cancellations.
create or replace function public.audit_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb := to_jsonb(old);
  v_new jsonb := case when tg_op = 'UPDATE' then to_jsonb(new) end;
  v_school uuid := old.school_id;
begin
  if tg_op = 'UPDATE' and v_old - 'updated_at' = v_new - 'updated_at' then return null; end if;
  if not exists (select 1 from schools where id = v_school) then return null; end if;
  insert into audit_logs (school_id, actor_profile_id, action, table_name, record_id, old_values, new_values)
  values (v_school, (select id from profiles where user_id = auth.uid()),
          lower(tg_op), tg_table_name, old.id, v_old, v_new);
  return null;
end $$;

create trigger trg_students_audit after update or delete on public.students
  for each row execute function public.audit_change();
create trigger trg_attendance_audit after update or delete on public.attendance
  for each row execute function public.audit_change();
create trigger trg_documents_cancel_audit after update on public.issued_documents
  for each row when (old.status = 'issued' and new.status = 'cancelled')
  execute function public.audit_change();
