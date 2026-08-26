REVOKE ALL ON FUNCTION public.complete_revision_session(uuid, smallint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_revision_session(uuid, smallint) FROM anon;
GRANT EXECUTE ON FUNCTION public.complete_revision_session(uuid, smallint) TO authenticated;