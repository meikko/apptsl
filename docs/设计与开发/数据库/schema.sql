-- PostgreSQL 16 / 评审草案。仅用于空白测试库。

BEGIN;

CREATE SCHEMA apptsl;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;

SET LOCAL search_path = apptsl, pg_catalog;

CREATE TABLE accounts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  uid varchar(6) NOT NULL,
  owner_id uuid NOT NULL,
  owner_role text NOT NULL DEFAULT 'owner',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  UNIQUE (uid),
  CHECK (uid ~ '^[0-9]{6}$'),
  CHECK (owner_role='owner'),
  CHECK (status IN ('active','disabled'))
);

CREATE TABLE vehicle_bindings (
  binding_id uuid NOT NULL DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  vin varchar(17),
  tesla_vehicle_id text,
  access_type text,
  hide_private boolean,
  nickname text,
  model_code text,
  model_name text,
  paint_code text,
  paint_name text,
  wheel_name text,
  capacity_kwh double precision,
  status text NOT NULL DEFAULT 'connecting',
  scopes text[] NOT NULL DEFAULT '{}',
  consented_at timestamptz NOT NULL,
  consent_version text NOT NULL,
  location_consent_at timestamptz,
  auth_state text NOT NULL DEFAULT 'valid',
  token_box bytea,
  key_id text,
  token_version integer NOT NULL DEFAULT 0,
  issued_at timestamptz,
  expires_at timestamptz,
  key_paired boolean,
  firmware text,
  telemetry_version text,
  config_version integer NOT NULL DEFAULT 0,
  config_ref text,
  config_state text NOT NULL DEFAULT 'none',
  config_error text,
  collection_from timestamptz,
  first_packet_at timestamptz,
  last_packet_at timestamptz,
  bound_at timestamptz,
  stopped_at timestamptz,
  purged_at timestamptz,
  cleanup_state text NOT NULL DEFAULT 'none',
  cleanup_attempts integer NOT NULL DEFAULT 0,
  cleanup_retry_at timestamptz,
  cleanup_error text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  cleanup_deadline_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (binding_id),
  FOREIGN KEY (account_id) REFERENCES accounts(id),
  UNIQUE (account_id,binding_id),
  CHECK (vin IS NULL OR vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),
  CHECK (status IN ('connecting','active','unbinding','ended')),
  CHECK ((status='ended')=(ended_at IS NOT NULL)),
  CHECK (status='ended' OR vin IS NOT NULL),
  CHECK (status<>'active' OR bound_at IS NOT NULL),
  CHECK (auth_state IN ('valid','reauth','removed')),
  CHECK ((token_box IS NULL)=(key_id IS NULL)),
  CHECK (config_state IN ('none','pending','synced','failed')),
  CHECK (cleanup_state IN ('none','pending','retry','verified','unknown','superseded')),
  CHECK (status<>'ended' OR (purged_at IS NOT NULL AND stopped_at IS NOT NULL)),
  CHECK (cleanup_state NOT IN ('pending','retry') OR (status IN ('unbinding','ended') AND vin IS NOT NULL AND token_box IS NOT NULL AND auth_state='valid' AND cleanup_retry_at IS NOT NULL AND cleanup_deadline_at IS NOT NULL AND cleanup_retry_at<=cleanup_deadline_at)),
  CHECK (status<>'ended' OR cleanup_state IN ('pending','retry') OR (vin IS NULL AND token_box IS NULL AND auth_state='removed' AND cleanup_retry_at IS NULL)),
  CHECK (cleanup_attempts>=0 AND token_version>=0 AND config_version>=0)
);

CREATE FUNCTION touch_binding() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END $$;
CREATE TRIGGER binding_progress BEFORE UPDATE ON vehicle_bindings
FOR EACH ROW EXECUTE FUNCTION touch_binding();

CREATE UNIQUE INDEX occupied_account ON vehicle_bindings (account_id) WHERE ended_at IS NULL;

CREATE UNIQUE INDEX occupied_vin ON vehicle_bindings (vin) WHERE ended_at IS NULL;

CREATE INDEX cleanup_queue ON vehicle_bindings (cleanup_retry_at) WHERE cleanup_state IN ('pending','retry');

CREATE INDEX binding_history ON vehicle_bindings (account_id,created_at DESC);

CREATE INDEX token_due ON vehicle_bindings (issued_at) WHERE auth_state='valid' AND ended_at IS NULL;

CREATE TABLE wechat_identities (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  app_id text NOT NULL,
  open_id text NOT NULL,
  role text NOT NULL,
  binding_id uuid,
  alias text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  FOREIGN KEY (account_id) REFERENCES accounts(id),
  FOREIGN KEY (account_id,binding_id) REFERENCES vehicle_bindings(account_id,binding_id),
  UNIQUE (app_id,open_id),
  UNIQUE (id,account_id,role),
  CHECK ((role='owner' AND binding_id IS NULL) OR (role='member' AND binding_id IS NOT NULL AND coalesce(trim(alias),'')<>''))
);

CREATE UNIQUE INDEX one_owner ON wechat_identities (account_id) WHERE role='owner';

CREATE INDEX family ON wechat_identities (binding_id) WHERE role='member';

ALTER TABLE accounts ADD FOREIGN KEY (owner_id,id,owner_role) REFERENCES wechat_identities(id,account_id,role) DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  identity_id uuid NOT NULL,
  client text NOT NULL,
  token_digest bytea NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  FOREIGN KEY (identity_id) REFERENCES wechat_identities(id) ON DELETE CASCADE,
  UNIQUE (token_digest),
  CHECK (client IN ('wx','h5')),
  CHECK (expires_at>created_at)
);

CREATE INDEX session_owner ON sessions (identity_id,client) WHERE revoked_at IS NULL;

CREATE INDEX session_expiry ON sessions (expires_at);

CREATE TABLE telemetry_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  binding_id uuid NOT NULL,
  event_time timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL,
  protocol_version text,
  is_resend boolean,
  dedup_key bytea NOT NULL,
  signals jsonb NOT NULL CHECK (jsonb_typeof(signals)='object'),
  location jsonb CHECK (jsonb_typeof(location)='object'),
  quality jsonb NOT NULL CHECK (jsonb_typeof(quality)='object'),
  FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id),
  PRIMARY KEY (id),
  UNIQUE (binding_id,source,dedup_key),
  CHECK (source IN ('telemetry','live','cached','connectivity'))
);

CREATE INDEX events_time ON telemetry_events (binding_id,event_time DESC,id);

CREATE TABLE coverage_intervals (
  binding_id uuid NOT NULL,
  signal_group text NOT NULL,
  start_at timestamptz NOT NULL,
  end_at timestamptz,
  state text NOT NULL,
  reason text,
  FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id),
  PRIMARY KEY (binding_id,signal_group,start_at),
  CHECK (end_at IS NULL OR end_at>start_at),
  CHECK (state IN ('covered','gap','denied','unconfigured','sleep_verified')),
  CHECK (state<>'sleep_verified' OR (signal_group IN ('drive','charge') AND end_at IS NOT NULL AND reason IS NOT NULL)),
  EXCLUDE USING gist (binding_id WITH =, signal_group WITH =, tstzrange(start_at,end_at,'[)') WITH &&)
);

CREATE UNIQUE INDEX open_coverage ON coverage_intervals (binding_id,signal_group) WHERE end_at IS NULL;

CREATE TABLE vehicle_snapshots (
  binding_id uuid NOT NULL,
  collected_at timestamptz,
  field_meta jsonb NOT NULL CHECK (jsonb_typeof(field_meta)='object'),
  state text,
  battery_level numeric(6,3) CHECK (battery_level BETWEEN 0 AND 100),
  rated_range_km double precision,
  est_range_km double precision,
  charge_limit_soc numeric(6,3) CHECK (charge_limit_soc BETWEEN 0 AND 100),
  charge_type text,
  charge_power_kw double precision,
  charger_voltage_v double precision,
  charger_current_a double precision,
  time_to_full_min double precision,
  charge_added_kwh double precision,
  speed_kmh double precision,
  power_kw double precision,
  shift_state text,
  inside_temp_c double precision,
  outside_temp_c double precision,
  climate_on boolean,
  battery_heater_on boolean,
  locked boolean,
  sentry_mode boolean,
  doors_open boolean,
  windows_open boolean,
  charge_port_open boolean,
  odometer_km double precision,
  software_version text,
  location_name text,
  FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id),
  PRIMARY KEY (binding_id),
  CHECK (state IN ('parked','driving','charging','asleep','offline')),
  CHECK (charge_type IN ('AC','DC')),
  CHECK (shift_state IN ('P','D','N','R'))
);

CREATE TABLE drives (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  binding_id uuid NOT NULL,
  start_at timestamptz(3) NOT NULL,
  end_at timestamptz(3),
  start_battery numeric(6,3) CHECK (start_battery BETWEEN 0 AND 100),
  end_battery numeric(6,3) CHECK (end_battery BETWEEN 0 AND 100),
  start_event_id uuid,
  end_event_id uuid,
  quality text NOT NULL CHECK (quality IN ('complete','partial','unknown')),
  rule_version integer NOT NULL,
  soc_ms bigint[],
  start_address text,
  end_address text,
  start_odometer_km double precision,
  end_odometer_km double precision,
  distance_km double precision,
  energy_used_kwh double precision,
  max_speed_kmh double precision,
  outside_temp_c double precision,
  FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id),
  PRIMARY KEY (id),
  UNIQUE (binding_id,id),
  CHECK (end_at IS NULL OR end_at>start_at),
  CHECK (soc_ms IS NULL OR (array_dims(soc_ms) IS NOT DISTINCT FROM '[1:10]' AND array_position(soc_ms,NULL) IS NULL AND 0<=ALL(soc_ms))),
  CHECK (distance_km>=0 AND max_speed_kmh>=0)
);

CREATE UNIQUE INDEX drives_open ON drives (binding_id) WHERE end_at IS NULL;

CREATE INDEX drives_page ON drives (binding_id,start_at DESC,id DESC) WHERE end_at IS NOT NULL;

CREATE TABLE drive_points (
  binding_id uuid NOT NULL,
  drive_id uuid NOT NULL,
  ts timestamptz(3) NOT NULL,
  event_refs jsonb NOT NULL CHECK (jsonb_typeof(event_refs)='object'),
  break_before boolean NOT NULL DEFAULT false,
  lat double precision,
  lng double precision,
  coord_system text,
  speed_kmh double precision,
  power_kw double precision,
  battery_level numeric(6,3) CHECK (battery_level BETWEEN 0 AND 100),
  elevation_m double precision,
  PRIMARY KEY (drive_id,ts),
  FOREIGN KEY (binding_id,drive_id) REFERENCES drives(binding_id,id) ON DELETE CASCADE,
  CHECK ((lat IS NULL)=(lng IS NULL) AND (lat IS NULL)=(coord_system IS NULL)),
  CHECK (lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180)
);

CREATE TABLE parking_sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  binding_id uuid NOT NULL,
  start_at timestamptz(3) NOT NULL,
  end_at timestamptz(3),
  start_battery numeric(6,3) CHECK (start_battery BETWEEN 0 AND 100),
  end_battery numeric(6,3) CHECK (end_battery BETWEEN 0 AND 100),
  start_event_id uuid,
  end_event_id uuid,
  quality text NOT NULL CHECK (quality IN ('complete','partial','unknown')),
  rule_version integer NOT NULL,
  previous_drive_id uuid,
  continuous boolean,
  had_charge boolean,
  FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id),
  PRIMARY KEY (id),
  UNIQUE (binding_id,id),
  CHECK (end_at IS NULL OR end_at>start_at),
  UNIQUE (previous_drive_id),
  FOREIGN KEY (binding_id,previous_drive_id) REFERENCES drives(binding_id,id)
);

CREATE UNIQUE INDEX parking_sessions_open ON parking_sessions (binding_id) WHERE end_at IS NULL;

CREATE INDEX parking_sessions_page ON parking_sessions (binding_id,start_at DESC,id DESC) WHERE end_at IS NOT NULL;

CREATE TABLE charges (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  binding_id uuid NOT NULL,
  start_at timestamptz(3) NOT NULL,
  end_at timestamptz(3),
  start_battery numeric(6,3) CHECK (start_battery BETWEEN 0 AND 100),
  end_battery numeric(6,3) CHECK (end_battery BETWEEN 0 AND 100),
  start_event_id uuid,
  end_event_id uuid,
  quality text NOT NULL CHECK (quality IN ('complete','partial','unknown')),
  rule_version integer NOT NULL,
  parking_id uuid,
  charge_type text,
  energy_added_kwh double precision,
  peak_power_kw double precision,
  avg_power_kw double precision,
  FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id),
  PRIMARY KEY (id),
  UNIQUE (binding_id,id),
  CHECK (end_at IS NULL OR end_at>start_at),
  FOREIGN KEY (binding_id,parking_id) REFERENCES parking_sessions(binding_id,id),
  CHECK (charge_type IN ('AC','DC')),
  CHECK (energy_added_kwh>=0)
);

CREATE UNIQUE INDEX charges_open ON charges (binding_id) WHERE end_at IS NULL;

CREATE INDEX charges_page ON charges (binding_id,start_at DESC,id DESC) WHERE end_at IS NOT NULL;

CREATE INDEX charges_parking ON charges(parking_id);

CREATE TABLE charge_samples (
  binding_id uuid NOT NULL,
  charge_id uuid NOT NULL,
  ts timestamptz(3) NOT NULL,
  event_refs jsonb NOT NULL CHECK (jsonb_typeof(event_refs)='object'),
  break_before boolean NOT NULL DEFAULT false,
  soc numeric(6,3) CHECK (soc BETWEEN 0 AND 100),
  power_kw double precision,
  voltage_v double precision,
  current_a double precision,
  heater_active boolean,
  PRIMARY KEY (charge_id,ts),
  FOREIGN KEY (binding_id,charge_id) REFERENCES charges(binding_id,id) ON DELETE CASCADE
);

CREATE TABLE battery_observations (
  binding_id uuid NOT NULL,
  ts timestamptz(3) NOT NULL,
  odometer_km double precision,
  capacity_kwh double precision,
  range_km double precision,
  full_evidence jsonb CHECK (jsonb_typeof(full_evidence)='object'),
  quality text NOT NULL CHECK (quality IN ('complete','partial','unknown')),
  rule_version integer NOT NULL,
  FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id),
  PRIMARY KEY (binding_id,ts),
  CHECK (range_km IS NULL OR (full_evidence IS NOT NULL AND full_evidence<>'{}'::jsonb))
);

CREATE TABLE ota_history (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  binding_id uuid NOT NULL,
  version text NOT NULL,
  observed_at timestamptz NOT NULL,
  installed_at timestamptz,
  odometer_km double precision,
  FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id),
  PRIMARY KEY (id),
  UNIQUE (binding_id,observed_at)
);

COMMIT;
