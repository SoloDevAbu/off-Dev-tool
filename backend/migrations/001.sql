CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  digest TEXT UNIQUE NOT NULL,
  suffix TEXT NOT NULL,
  offer TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('pending','failed','paid','refunded','revoked')),
  plan TEXT NOT NULL,
  seats INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 100),
  tools TEXT NOT NULL,
  expires INTEGER
);
CREATE TABLE events (
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id),
  kind TEXT NOT NULL,
  PRIMARY KEY(provider,event_id)
);
CREATE TABLE devices (
  order_id TEXT NOT NULL REFERENCES orders(id),
  device TEXT NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY(order_id,device)
);
PRAGMA user_version = 1;
