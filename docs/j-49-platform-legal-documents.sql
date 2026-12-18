BEGIN;

CREATE TABLE public.platform_legal_documents (
  document_type text PRIMARY KEY CHECK (document_type IN ('privacy', 'terms')),
  content text NOT NULL CHECK (length(content) BETWEEN 1 AND 50000 AND content ~ '[^[:space:]]'),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE public.platform_legal_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_legal_documents FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.platform_legal_documents TO anon, authenticated;
CREATE POLICY "Public legal documents are readable" ON public.platform_legal_documents
FOR SELECT TO anon, authenticated USING (true);

-- No seeded legal text. The administrator publishes the approved documents.
CREATE FUNCTION public.save_platform_legal_document(p_type text, p_content text)
RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE saved_at timestamptz;
BEGIN
  PERFORM 1 FROM public.platform_administrators
  WHERE user_id = auth.uid() AND active FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Platform administrator access required' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.platform_legal_documents AS document (document_type, content)
  VALUES (p_type, p_content)
  ON CONFLICT (document_type) DO UPDATE
    SET content = EXCLUDED.content, updated_at = clock_timestamp()
  RETURNING updated_at INTO saved_at;
  RETURN saved_at;
END;
$$;

REVOKE ALL ON FUNCTION public.save_platform_legal_document(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_platform_legal_document(text, text) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
