-- Columns the application expects. Added here (idempotently) so that the
-- migration chain can build the schema from an empty database: the ALTER
-- COLUMN below depends on topics.last_revised existing first.
ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS short_code TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS exam_date DATE;

ALTER TABLE public.topics
  ADD COLUMN IF NOT EXISTS syllabus_code TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS last_revised TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS revision_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.topics
  ALTER COLUMN last_revised TYPE timestamptz USING last_revised::timestamptz;

ALTER TABLE public.topics
  DROP CONSTRAINT IF EXISTS topics_confidence_range;
ALTER TABLE public.topics
  ADD CONSTRAINT topics_confidence_range CHECK (confidence BETWEEN 1 AND 5);

ALTER TABLE public.topics
  DROP CONSTRAINT IF EXISTS topics_revision_count_nonneg;
ALTER TABLE public.topics
  ADD CONSTRAINT topics_revision_count_nonneg CHECK (revision_count >= 0);

CREATE OR REPLACE FUNCTION public.complete_revision_session(
  p_session_id uuid,
  p_confidence smallint DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_topic_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_confidence IS NOT NULL AND (p_confidence < 1 OR p_confidence > 5) THEN
    RAISE EXCEPTION 'Confidence must be between 1 and 5';
  END IF;

  UPDATE public.sessions
     SET status = 'completed'
   WHERE id = p_session_id
     AND user_id = auth.uid()
  RETURNING topic_id INTO v_topic_id;

  IF v_topic_id IS NULL THEN
    RAISE EXCEPTION 'Session not found';
  END IF;

  UPDATE public.topics
     SET last_revised = now(),
         revision_count = revision_count + 1,
         confidence = COALESCE(p_confidence, confidence)
   WHERE id = v_topic_id
     AND user_id = auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public.complete_revision_session(uuid, smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_revision_session(uuid, smallint) TO authenticated;