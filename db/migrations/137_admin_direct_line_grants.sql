-- Admins must receive explicit line grants just like operators/viewers.
-- Previously the admin branch only checked grants to their managed users.
-- No grants, ownership, roles, or user records are changed by this migration.
BEGIN;

CREATE OR REPLACE FUNCTION get_accessible_line_ids(p_user_id UUID)
RETURNS SETOF UUID
LANGUAGE plpgsql STABLE SECURITY INVOKER AS $$
DECLARE
  v_role TEXT;
  v_is_super BOOLEAN;
BEGIN
  SELECT role::text, is_super_admin
    INTO v_role, v_is_super
    FROM users
   WHERE id = p_user_id AND is_active = true;

  IF NOT FOUND THEN RETURN; END IF;

  IF v_is_super THEN
    RETURN QUERY SELECT id FROM whatsapp_lines;
    RETURN;
  END IF;

  IF v_role = 'admin' THEN
    RETURN QUERY
      WITH my_operators AS (
        SELECT id FROM users
         WHERE manager_id = p_user_id AND is_active = true
      )
      SELECT DISTINCT wl.id
        FROM whatsapp_lines wl
       WHERE wl.owner_user_id = p_user_id
          OR wl.owner_user_id IN (SELECT id FROM my_operators)
          OR wl.owner_user_id IS NULL
          OR EXISTS (
               SELECT 1 FROM line_grants lg
                WHERE lg.line_id = wl.id
                  AND (lg.granted_to = p_user_id
                       OR lg.granted_to IN (SELECT id FROM my_operators))
             );
    RETURN;
  END IF;

  RETURN QUERY
    SELECT DISTINCT wl.id
      FROM whatsapp_lines wl
     WHERE wl.owner_user_id = p_user_id
        OR EXISTS (
             SELECT 1 FROM line_grants lg
              WHERE lg.line_id = wl.id AND lg.granted_to = p_user_id
           );
END;
$$;

COMMENT ON FUNCTION get_accessible_line_ids IS
  'Visible/usable lines: super_admin all; admin own+active managed users+system+direct/managed grants; operator/viewer own+direct grants. Inactive/unknown users get none.';

COMMIT;
