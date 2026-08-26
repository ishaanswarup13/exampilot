-- 1. Single source of truth for exam dates: the exams table.
ALTER TABLE public.subjects DROP COLUMN IF EXISTS exam_date;

-- 2. Replacement-session lineage (nullable for existing rows).
ALTER TABLE public.sessions
  ADD COLUMN IF NOT EXISTS rescheduled_from_session_id UUID
  REFERENCES public.sessions(id) ON DELETE SET NULL;

-- At most one automatic replacement per original session.
CREATE UNIQUE INDEX IF NOT EXISTS sessions_replacement_of_uidx
  ON public.sessions (rescheduled_from_session_id)
  WHERE rescheduled_from_session_id IS NOT NULL;

-- 3. Atomic, retry-safe missed-session rescheduling.
-- SECURITY INVOKER: RLS on public.sessions/exams/availability enforces ownership.
CREATE OR REPLACE FUNCTION public.miss_session_and_reschedule(
  p_session_id uuid,
  p_today date,
  p_replacement_date date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_session public.sessions%ROWTYPE;
  v_existing public.sessions%ROWTYPE;
  v_exam_date date;
  v_capacity integer;
  v_booked integer;
  v_new_id uuid;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_today IS NULL OR p_today < (now() AT TIME ZONE 'utc')::date - 1
     OR p_today > (now() AT TIME ZONE 'utc')::date + 1 THEN
    RAISE EXCEPTION 'Invalid calendar date';
  END IF;

  SELECT * INTO v_session FROM public.sessions
   WHERE id = p_session_id AND user_id = v_user;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session not found';
  END IF;

  -- Idempotency: already processed -> report the existing replacement.
  IF v_session.status <> 'planned' THEN
    SELECT * INTO v_existing FROM public.sessions
     WHERE rescheduled_from_session_id = v_session.id AND user_id = v_user;
    RETURN jsonb_build_object(
      'outcome', CASE WHEN FOUND THEN 'already_rescheduled' ELSE 'already_handled' END,
      'rescheduled_to', CASE WHEN FOUND THEN v_existing.scheduled_date ELSE NULL END,
      'replacement_id', CASE WHEN FOUND THEN v_existing.id ELSE NULL END
    );
  END IF;

  -- Relevant exam comes from the database, never the client.
  SELECT min(e.exam_date) INTO v_exam_date
    FROM public.exams e
   WHERE e.user_id = v_user
     AND e.subject_id = v_session.subject_id
     AND e.exam_date >= p_today;

  IF p_replacement_date IS NOT NULL THEN
    IF p_replacement_date <= p_today THEN
      RAISE EXCEPTION 'Replacement date must be in the future';
    END IF;
    IF v_exam_date IS NOT NULL AND p_replacement_date >= v_exam_date THEN
      RAISE EXCEPTION 'Replacement date must fall strictly before the exam';
    END IF;

    SELECT COALESCE(a.minutes, 0) INTO v_capacity
      FROM public.availability a
     WHERE a.user_id = v_user
       AND a.weekday = EXTRACT(DOW FROM p_replacement_date)::smallint;
    v_capacity := COALESCE(v_capacity, 0);

    SELECT COALESCE(sum(s.duration_minutes), 0) INTO v_booked
      FROM public.sessions s
     WHERE s.user_id = v_user
       AND s.scheduled_date = p_replacement_date
       AND s.status <> 'missed';

    IF v_capacity <= 0 OR v_booked + v_session.duration_minutes > v_capacity THEN
      RAISE EXCEPTION 'No capacity on the requested replacement day';
    END IF;
  END IF;

  UPDATE public.sessions
     SET status = 'missed'
   WHERE id = v_session.id AND user_id = v_user AND status = 'planned';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'already_handled', 'rescheduled_to', NULL);
  END IF;

  IF p_replacement_date IS NULL THEN
    RETURN jsonb_build_object('outcome', 'no_slot', 'rescheduled_to', NULL);
  END IF;

  INSERT INTO public.sessions (
    user_id, subject_id, topic_id, scheduled_date, duration_minutes,
    status, priority, reschedule_count, rescheduled_from_date, rescheduled_from_session_id
  ) VALUES (
    v_user, v_session.subject_id, v_session.topic_id, p_replacement_date,
    v_session.duration_minutes, 'planned', v_session.priority,
    v_session.reschedule_count + 1, v_session.scheduled_date, v_session.id
  )
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_new_id;

  IF v_new_id IS NULL THEN
    SELECT * INTO v_existing FROM public.sessions
     WHERE user_id = v_user
       AND (rescheduled_from_session_id = v_session.id
            OR (topic_id = v_session.topic_id AND scheduled_date = p_replacement_date
                AND status = 'planned'))
     LIMIT 1;
    RETURN jsonb_build_object(
      'outcome', 'already_rescheduled',
      'rescheduled_to', v_existing.scheduled_date,
      'replacement_id', v_existing.id
    );
  END IF;

  RETURN jsonb_build_object(
    'outcome', 'rescheduled',
    'rescheduled_to', p_replacement_date,
    'replacement_id', v_new_id
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.miss_session_and_reschedule(uuid, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.miss_session_and_reschedule(uuid, date, date) TO authenticated;

-- 4. Server-validated Move to Today.
CREATE OR REPLACE FUNCTION public.move_session_to_today(
  p_session_id uuid,
  p_today date,
  p_override boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_session public.sessions%ROWTYPE;
  v_exam_date date;
  v_capacity integer;
  v_booked integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_today IS NULL OR p_today < (now() AT TIME ZONE 'utc')::date - 1
     OR p_today > (now() AT TIME ZONE 'utc')::date + 1 THEN
    RAISE EXCEPTION 'Invalid calendar date';
  END IF;

  SELECT * INTO v_session FROM public.sessions
   WHERE id = p_session_id AND user_id = v_user;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session not found';
  END IF;

  IF v_session.status <> 'planned' THEN
    RAISE EXCEPTION 'This session is no longer planned';
  END IF;

  -- Idempotent: already on today, nothing to do.
  IF v_session.scheduled_date = p_today THEN
    RETURN jsonb_build_object('outcome', 'already_today', 'scheduled_date', p_today);
  END IF;

  IF v_session.scheduled_date < p_today THEN
    RAISE EXCEPTION 'Only future sessions can be moved to today';
  END IF;

  -- Topic/subject relationship must still be coherent.
  IF NOT EXISTS (
    SELECT 1 FROM public.topics t
     WHERE t.id = v_session.topic_id
       AND t.user_id = v_user
       AND t.subject_id = v_session.subject_id
  ) THEN
    RAISE EXCEPTION 'Session topic no longer belongs to this subject';
  END IF;

  SELECT min(e.exam_date) INTO v_exam_date
    FROM public.exams e
   WHERE e.user_id = v_user
     AND e.subject_id = v_session.subject_id
     AND e.exam_date >= p_today;

  IF v_exam_date IS NOT NULL AND p_today >= v_exam_date THEN
    RAISE EXCEPTION 'That exam is today or has already passed';
  END IF;

  IF NOT p_override THEN
    SELECT COALESCE(a.minutes, 0) INTO v_capacity
      FROM public.availability a
     WHERE a.user_id = v_user
       AND a.weekday = EXTRACT(DOW FROM p_today)::smallint;
    v_capacity := COALESCE(v_capacity, 0);

    SELECT COALESCE(sum(s.duration_minutes), 0) INTO v_booked
      FROM public.sessions s
     WHERE s.user_id = v_user
       AND s.scheduled_date = p_today
       AND s.status <> 'missed'
       AND s.id <> v_session.id;

    IF v_booked + v_session.duration_minutes > v_capacity THEN
      RETURN jsonb_build_object('outcome', 'full', 'remaining', GREATEST(0, v_capacity - v_booked));
    END IF;
  END IF;

  UPDATE public.sessions
     SET scheduled_date = p_today
   WHERE id = v_session.id AND user_id = v_user AND status = 'planned';

  RETURN jsonb_build_object('outcome', 'moved', 'scheduled_date', p_today);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.move_session_to_today(uuid, date, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.move_session_to_today(uuid, date, boolean) TO authenticated;