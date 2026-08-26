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
  v_duplicate uuid;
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

  IF v_session.scheduled_date = p_today THEN
    RETURN jsonb_build_object('outcome', 'already_today', 'scheduled_date', p_today);
  END IF;

  IF v_session.scheduled_date < p_today THEN
    RAISE EXCEPTION 'Only future sessions can be moved to today';
  END IF;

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

  -- The same topic can only be planned once per day; report it instead of
  -- surfacing a raw unique-violation to the student.
  SELECT s.id INTO v_duplicate
    FROM public.sessions s
   WHERE s.user_id = v_user
     AND s.topic_id = v_session.topic_id
     AND s.scheduled_date = p_today
     AND s.status = 'planned'
     AND s.id <> v_session.id
   LIMIT 1;

  IF v_duplicate IS NOT NULL THEN
    RETURN jsonb_build_object('outcome', 'duplicate', 'existing_id', v_duplicate);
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

  BEGIN
    UPDATE public.sessions
       SET scheduled_date = p_today
     WHERE id = v_session.id AND user_id = v_user AND status = 'planned';
  EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('outcome', 'duplicate');
  END;

  RETURN jsonb_build_object('outcome', 'moved', 'scheduled_date', p_today);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.move_session_to_today(uuid, date, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.move_session_to_today(uuid, date, boolean) TO authenticated;