-- 1. Guarantee application columns exist (idempotent; matches repaired migration chain)
ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS short_code TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT;

ALTER TABLE public.topics
  ADD COLUMN IF NOT EXISTS syllabus_code TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS last_revised TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS revision_count INTEGER NOT NULL DEFAULT 0;

-- 2. Backwards-compatible rescheduling provenance
ALTER TABLE public.sessions
  ADD COLUMN IF NOT EXISTS rescheduled_from_date DATE;

-- 3. Indexes
CREATE INDEX IF NOT EXISTS topics_user_subject_idx ON public.topics (user_id, subject_id);
CREATE INDEX IF NOT EXISTS subjects_user_idx ON public.subjects (user_id);
CREATE INDEX IF NOT EXISTS exams_user_date_idx ON public.exams (user_id, exam_date);
CREATE INDEX IF NOT EXISTS sessions_topic_idx ON public.sessions (topic_id);

-- 4. Remove duplicate planned sessions, then forbid new ones
DELETE FROM public.sessions s
 USING public.sessions keep
 WHERE s.status = 'planned'
   AND keep.status = 'planned'
   AND s.user_id = keep.user_id
   AND s.topic_id = keep.topic_id
   AND s.scheduled_date = keep.scheduled_date
   AND s.ctid > keep.ctid;

CREATE UNIQUE INDEX IF NOT EXISTS sessions_planned_topic_day_uidx
  ON public.sessions (user_id, topic_id, scheduled_date)
  WHERE status = 'planned';

-- 5. Session status must be one of the three known values
ALTER TABLE public.sessions DROP CONSTRAINT IF EXISTS sessions_status_valid;
ALTER TABLE public.sessions
  ADD CONSTRAINT sessions_status_valid CHECK (status IN ('planned', 'completed', 'missed'));

-- 6. Idempotent, RLS-respecting completion (no SECURITY DEFINER needed)
DROP FUNCTION IF EXISTS public.complete_revision_session(uuid, smallint);

CREATE FUNCTION public.complete_revision_session(
  p_session_id uuid,
  p_confidence smallint DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_topic_id uuid;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_confidence IS NOT NULL AND (p_confidence < 1 OR p_confidence > 5) THEN
    RAISE EXCEPTION 'Confidence must be between 1 and 5';
  END IF;

  -- Atomic planned -> completed transition, scoped to the caller.
  -- RLS on public.sessions applies because this runs as the invoker.
  UPDATE public.sessions
     SET status = 'completed'
   WHERE id = p_session_id
     AND user_id = v_user
     AND status = 'planned'
  RETURNING topic_id INTO v_topic_id;

  IF v_topic_id IS NULL THEN
    -- Either the session is not ours/not visible, or it is no longer planned.
    IF EXISTS (SELECT 1 FROM public.sessions WHERE id = p_session_id AND user_id = v_user) THEN
      RETURN false; -- already completed or missed: never increment twice
    END IF;
    RAISE EXCEPTION 'Session not found';
  END IF;

  -- Topic is derived from the session, never supplied by the client.
  UPDATE public.topics
     SET last_revised = now(),
         revision_count = revision_count + 1,
         confidence = COALESCE(p_confidence, confidence)
   WHERE id = v_topic_id
     AND user_id = v_user;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_revision_session(uuid, smallint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_revision_session(uuid, smallint) FROM anon;
GRANT EXECUTE ON FUNCTION public.complete_revision_session(uuid, smallint) TO authenticated;