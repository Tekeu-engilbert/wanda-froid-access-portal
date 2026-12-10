DROP POLICY IF EXISTS equipment_status_change_log_deny_all
ON private.equipment_status_change_log;

CREATE POLICY equipment_status_change_log_deny_all
ON private.equipment_status_change_log
FOR ALL
TO PUBLIC
USING (false)
WITH CHECK (false);
