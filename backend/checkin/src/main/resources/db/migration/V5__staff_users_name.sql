-- The activity's minimum data model lists a name on staff accounts.
-- Existing accounts get their username as the name, then the column becomes required.
ALTER TABLE staff_users ADD COLUMN name VARCHAR(100);
UPDATE staff_users SET name = username WHERE name IS NULL;
ALTER TABLE staff_users ALTER COLUMN name SET NOT NULL;
