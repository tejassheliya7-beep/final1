CREATE TABLE slots (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  zone TEXT NOT NULL,
  type TEXT NOT NULL,
  status TEXT DEFAULT 'available',
  is_converted BOOLEAN DEFAULT false,
  converted_from TEXT,
  converted_to TEXT,
  conversion_ratio INTEGER DEFAULT 1,
  original_zone TEXT
);

CREATE TABLE vehicles (
  id TEXT PRIMARY KEY,
  plate TEXT NOT NULL,
  type TEXT NOT NULL,
  owner TEXT,
  phone TEXT,
  slot_id TEXT REFERENCES slots(id),
  entry_time BIGINT NOT NULL,
  exit_time BIGINT,
  amount NUMERIC,
  photo_url TEXT
);

CREATE TABLE registered_vehicles (
  id TEXT PRIMARY KEY,
  plate TEXT NOT NULL UNIQUE,
  owner_name TEXT,
  vehicle_type TEXT,
  id_dept TEXT,
  status TEXT DEFAULT 'Active',
  registered_at BIGINT
);

CREATE TABLE visitor_passes (
  id TEXT PRIMARY KEY,
  plate TEXT NOT NULL,
  owner_name TEXT,
  vehicle_type TEXT,
  slot_id TEXT,
  issued_at BIGINT,
  expires_at BIGINT,
  status TEXT DEFAULT 'active'
);

CREATE TABLE billing_config (
  id SERIAL PRIMARY KEY,
  vehicle_type TEXT UNIQUE,
  hourly_rate NUMERIC DEFAULT 0,
  mode TEXT DEFAULT 'college'
);

CREATE TABLE activity_log (
  id TEXT PRIMARY KEY,
  plate TEXT,
  owner TEXT,
  vehicle_type TEXT,
  slot_code TEXT,
  entry_time BIGINT,
  exit_time BIGINT,
  duration_minutes INTEGER,
  fee NUMERIC DEFAULT 0,
  logged_at BIGINT
);

CREATE TABLE alerts (
  id TEXT PRIMARY KEY,
  type TEXT,
  message TEXT,
  plate TEXT,
  slot_code TEXT,
  created_at BIGINT,
  resolved BOOLEAN DEFAULT false
);

INSERT INTO billing_config (vehicle_type, hourly_rate, mode) VALUES
('car', 20, 'college'),
('bike', 10, 'college'),
('ev', 15, 'college'),
('suv', 30, 'college'),
('bus', 50, 'college');
