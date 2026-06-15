CREATE OR REPLACE FUNCTION get_membership_stats(p_club_id UUID)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'total', count(*),
    'new_this_month', count(*) FILTER (WHERE created_at >= date_trunc('month', now())),
    'churned', count(*) FILTER (WHERE deleted_at IS NOT NULL),
    'by_status', (
      SELECT json_object_agg(status, count)
      FROM (
        SELECT status, count(*) as count
        FROM members
        WHERE club_id = p_club_id
        GROUP BY status
      ) s
    ),
    'by_team', (
      SELECT json_object_agg(COALESCE(team_id::text, 'unassigned'), count)
      FROM (
        SELECT team_id, count(*) as count
        FROM club_memberships
        WHERE club_id = p_club_id
        GROUP BY team_id
      ) t
    )
  ) INTO result
  FROM members 
  WHERE club_id = p_club_id;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_financial_stats(p_club_id UUID)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'collected', coalesce(sum(amount) FILTER (WHERE status='paid'),0),
    'outstanding', coalesce(sum(amount) FILTER (WHERE status='sent'),0),
    'overdue', coalesce(sum(amount) FILTER (WHERE status='overdue'),0),
    'revenue', coalesce(sum(amount) FILTER (WHERE status='paid'),0),
    'by_period', (
      SELECT json_object_agg(month, amount)
      FROM (
        SELECT to_char(created_at, 'YYYY-MM') as month, sum(amount) as amount
        FROM invoices
        WHERE club_id = p_club_id AND status = 'paid'
        GROUP BY to_char(created_at, 'YYYY-MM')
      ) p
    )
  ) INTO result
  FROM invoices 
  WHERE club_id = p_club_id;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_attendance_stats(p_club_id UUID)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'total_sessions', count(*),
    'avg_rate', round(avg(attendance_rate),1),
    'per_course', (
      SELECT json_object_agg(course_id, avg_rate)
      FROM (
        SELECT course_id, round(avg(attendance_rate),1) as avg_rate
        FROM attendance_sessions
        WHERE club_id = p_club_id AND course_id IS NOT NULL
        GROUP BY course_id
      ) c
    ),
    'per_team', (
      SELECT json_object_agg(team_id, avg_rate)
      FROM (
        SELECT team_id, round(avg(attendance_rate),1) as avg_rate
        FROM attendance_sessions
        WHERE club_id = p_club_id AND team_id IS NOT NULL
        GROUP BY team_id
      ) t
    )
  ) INTO result
  FROM attendance_sessions 
  WHERE club_id = p_club_id;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_event_stats(p_club_id UUID)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'total_events', count(*),
    'total_capacity', coalesce(sum(capacity),0),
    'upcoming', count(*) FILTER (WHERE start_date >= now()),
    'registrations', (
      SELECT count(*) FROM registrations r
      JOIN events e ON e.id = r.event_id
      WHERE e.club_id = p_club_id
    ),
    'waitlist', (
      SELECT count(*) FROM waitlist w
      JOIN events e ON e.id = w.event_id
      WHERE e.club_id = p_club_id
    )
  ) INTO result
  FROM events 
  WHERE club_id = p_club_id;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_growth_trends(p_club_id UUID)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  WITH months AS (
    SELECT generate_series(
      date_trunc('month', now() - interval '11 months'),
      date_trunc('month', now()),
      interval '1 month'
    ) as month_date
  )
  SELECT json_agg(
    json_build_object(
      'month', to_char(m.month_date, 'YYYY-MM'),
      'member_count', count(mem.id)
    )
  ) INTO result
  FROM months m
  LEFT JOIN members mem ON mem.club_id = p_club_id 
    AND mem.created_at <= m.month_date + interval '1 month' - interval '1 second'
    AND (mem.deleted_at IS NULL OR mem.deleted_at > m.month_date + interval '1 month' - interval '1 second')
  GROUP BY m.month_date
  ORDER BY m.month_date;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
