CREATE TABLE IF NOT EXISTS email_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  template TEXT NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL CHECK (status IN ('pending', 'sent', 'failed', 'bounced')) DEFAULT 'pending',
  sent_at TIMESTAMPTZ,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE email_queue ENABLE ROW LEVEL SECURITY;

-- Only admins can view the email queue
CREATE POLICY "Admins can view email queue" ON email_queue
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM club_memberships
      WHERE club_memberships.user_id = auth.uid()
      AND club_memberships.role = 'admin'
    )
  );

-- Only admins can insert into email queue
CREATE POLICY "Admins can insert into email queue" ON email_queue
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM club_memberships
      WHERE club_memberships.user_id = auth.uid()
      AND club_memberships.role = 'admin'
    )
  );

-- Only admins can update email queue
CREATE POLICY "Admins can update email queue" ON email_queue
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM club_memberships
      WHERE club_memberships.user_id = auth.uid()
      AND club_memberships.role = 'admin'
    )
  );
