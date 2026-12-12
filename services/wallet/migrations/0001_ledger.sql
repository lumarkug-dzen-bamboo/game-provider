-- Wallet / ledger schema (PostgreSQL 16+).
-- Money is stored as BIGINT minor units. Writes run in SERIALIZABLE
-- transactions; balances are a materialised projection of ledger_entries.

CREATE TABLE ledger_accounts (
    id            TEXT PRIMARY KEY,               -- e.g. player:42:real:EUR
    owner_class   TEXT NOT NULL,                  -- player | house | clearing
    currency      TEXT NOT NULL,
    legal_entity  TEXT NOT NULL,                  -- licence/entity that owns the liability
    segregated    BOOLEAN NOT NULL DEFAULT FALSE, -- player funds held apart from operating funds
    balance       BIGINT NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT player_non_negative CHECK (owner_class <> 'player' OR balance >= 0)
);

CREATE TABLE ledger_transactions (
    id               UUID PRIMARY KEY,
    idempotency_key  TEXT NOT NULL UNIQUE,
    type             TEXT NOT NULL,
    rollback_of      UUID UNIQUE REFERENCES ledger_transactions(id),
    meta             JSONB NOT NULL DEFAULT '{}',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ledger_entries (
    id              BIGSERIAL PRIMARY KEY,
    transaction_id  UUID NOT NULL REFERENCES ledger_transactions(id),
    account_id      TEXT NOT NULL REFERENCES ledger_accounts(id),
    currency        TEXT NOT NULL,
    amount          BIGINT NOT NULL CHECK (amount <> 0)
);

CREATE INDEX ledger_entries_account_idx ON ledger_entries (account_id, id);
CREATE INDEX ledger_entries_tx_idx ON ledger_entries (transaction_id);

-- Ledger is append-only: no UPDATE/DELETE on entries or transactions.
REVOKE UPDATE, DELETE ON ledger_entries, ledger_transactions FROM PUBLIC;
