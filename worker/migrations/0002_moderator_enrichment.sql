ALTER TABLE submissions ADD COLUMN approval_json TEXT CHECK (approval_json IS NULL OR json_valid(approval_json));
ALTER TABLE moderation_log ADD COLUMN approval_json TEXT CHECK (approval_json IS NULL OR json_valid(approval_json));
