CREATE TABLE submissions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('datapoint','report')),
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','admitted','rejected','superseded','resolved')),
  politician_id TEXT,
  replaces_id TEXT,
  replaced_by TEXT,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  content_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  review_note TEXT NOT NULL DEFAULT '',
  operation_id TEXT
);
CREATE INDEX submissions_queue ON submissions(state,created_at DESC,id DESC);
CREATE INDEX submissions_kind ON submissions(kind,state);
CREATE INDEX submissions_person ON submissions(politician_id,state);
CREATE TABLE suppressed_starter_events (
  event_id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL
);
CREATE TABLE moderation_log (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL,
  action TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  reason TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE TABLE rate_limits (
  network_token TEXT NOT NULL,
  scope TEXT NOT NULL,
  window INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (network_token,scope,window)
);
CREATE INDEX rate_limits_expiry ON rate_limits(window);
