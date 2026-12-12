// Package ledger implements the double-entry journal that is the single source
// of truth for money on the platform. Every movement (deposit, bet, win,
// rollback, bonus, withdrawal, affiliate commission) is a Transaction whose
// entries sum to zero per currency.
//
// Amounts are integers in minor units (cents for fiat, 1e-6 for USDT/USDC),
// never floats.
package ledger

import (
	"errors"
	"fmt"
	"sort"
	"strings"
	"sync"
	"time"
)

var (
	ErrUnbalanced          = errors.New("ledger: entries do not sum to zero per currency")
	ErrInsufficientFunds   = errors.New("ledger: insufficient funds")
	ErrIdempotencyConflict = errors.New("ledger: idempotency key reused with a different payload")
	ErrNotFound            = errors.New("ledger: transaction not found")
	ErrAlreadyRolledBack   = errors.New("ledger: transaction already rolled back")
	ErrInvalid             = errors.New("ledger: invalid transaction")
)

// Currency is an ISO 4217 code or a stablecoin ticker (USDT, USDC).
type Currency string

// AccountID is a structured string, e.g. "player:42:real:EUR".
// The first segment is the owner class; see the Account* helpers.
type AccountID string

// IsPlayer reports whether the account holds player money. Player accounts
// are liabilities that must never go negative and must be backed 1:1 by
// segregated funds (Curaçao LOK requirement, incl. crypto from 2027-06).
func (a AccountID) IsPlayer() bool { return strings.HasPrefix(string(a), "player:") }

func PlayerReal(playerID string, c Currency) AccountID {
	return AccountID(fmt.Sprintf("player:%s:real:%s", playerID, c))
}
func PlayerBonus(playerID string, c Currency) AccountID {
	return AccountID(fmt.Sprintf("player:%s:bonus:%s", playerID, c))
}

// System accounts. They may go negative (e.g. house GGR on a losing day).
func HouseGame(c Currency) AccountID         { return AccountID("house:game:" + string(c)) }
func HouseBonusExpense(c Currency) AccountID { return AccountID("house:bonus_expense:" + string(c)) }
func HouseAffiliate(c Currency) AccountID    { return AccountID("house:affiliate_expense:" + string(c)) }
func PSPClearing(psp string, c Currency) AccountID {
	return AccountID(fmt.Sprintf("clearing:psp:%s:%s", psp, c))
}

type TxType string

const (
	TxDeposit    TxType = "deposit"
	TxWithdrawal TxType = "withdrawal"
	TxBet        TxType = "bet"
	TxWin        TxType = "win"
	TxRollback   TxType = "rollback"
	TxBonusGrant TxType = "bonus_grant"
	TxAffiliate  TxType = "affiliate_commission"
	TxAdjustment TxType = "adjustment"
)

type Entry struct {
	Account  AccountID `json:"account"`
	Currency Currency  `json:"currency"`
	Amount   int64     `json:"amount"` // signed, minor units
}

type Transaction struct {
	ID             string            `json:"id"`
	IdempotencyKey string            `json:"idempotency_key"`
	Type           TxType            `json:"type"`
	Entries        []Entry           `json:"entries"`
	Meta           map[string]string `json:"meta,omitempty"`
	RollbackOf     string            `json:"rollback_of,omitempty"`
	CreatedAt      time.Time         `json:"created_at"`
}

// Store persists transactions atomically. The in-memory implementation is for
// tests and local dev; production uses PostgreSQL (see migrations/) with
// SERIALIZABLE transactions and a unique index on idempotency_key.
type Store interface {
	// Apply validates balances and appends tx atomically. Implementations must
	// guarantee that concurrent Apply calls cannot overdraw a player account.
	Apply(tx Transaction) (Transaction, error)
	Get(id string) (Transaction, error)
	GetByKey(idempotencyKey string) (Transaction, error)
	Balance(acc AccountID) int64
	Accounts(prefix string) map[AccountID]int64
}

// Validate checks structural invariants that don't depend on state.
func (t Transaction) Validate() error {
	if t.IdempotencyKey == "" || t.Type == "" || len(t.Entries) < 2 {
		return ErrInvalid
	}
	sums := map[Currency]int64{}
	for _, e := range t.Entries {
		if e.Account == "" || e.Currency == "" || e.Amount == 0 {
			return ErrInvalid
		}
		sums[e.Currency] += e.Amount
	}
	for _, s := range sums {
		if s != 0 {
			return ErrUnbalanced
		}
	}
	return nil
}

// samePayload is used for idempotency: a retried request with the same key
// must describe the same money movement.
func samePayload(a, b Transaction) bool {
	if a.Type != b.Type || a.RollbackOf != b.RollbackOf || len(a.Entries) != len(b.Entries) {
		return false
	}
	norm := func(es []Entry) []Entry {
		c := append([]Entry(nil), es...)
		sort.Slice(c, func(i, j int) bool {
			if c[i].Account != c[j].Account {
				return c[i].Account < c[j].Account
			}
			return c[i].Amount < c[j].Amount
		})
		return c
	}
	x, y := norm(a.Entries), norm(b.Entries)
	for i := range x {
		if x[i] != y[i] {
			return false
		}
	}
	return true
}

// MemoryStore is a goroutine-safe in-memory Store.
type MemoryStore struct {
	mu         sync.Mutex
	seq        int64
	txs        map[string]Transaction
	byKey      map[string]string
	rolledBack map[string]string
	balances   map[AccountID]int64
	now        func() time.Time
}

func NewMemoryStore() *MemoryStore {
	return &MemoryStore{
		txs:        map[string]Transaction{},
		byKey:      map[string]string{},
		rolledBack: map[string]string{},
		balances:   map[AccountID]int64{},
		now:        time.Now,
	}
}

func (s *MemoryStore) Apply(tx Transaction) (Transaction, error) {
	if err := tx.Validate(); err != nil {
		return Transaction{}, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	if id, ok := s.byKey[tx.IdempotencyKey]; ok {
		prev := s.txs[id]
		if !samePayload(prev, tx) {
			return Transaction{}, ErrIdempotencyConflict
		}
		return prev, nil
	}
	if tx.RollbackOf != "" {
		if _, ok := s.txs[tx.RollbackOf]; !ok {
			return Transaction{}, ErrNotFound
		}
		if _, done := s.rolledBack[tx.RollbackOf]; done {
			return Transaction{}, ErrAlreadyRolledBack
		}
	}
	next := map[AccountID]int64{}
	for _, e := range tx.Entries {
		if _, ok := next[e.Account]; !ok {
			next[e.Account] = s.balances[e.Account]
		}
		next[e.Account] += e.Amount
	}
	for acc, bal := range next {
		if acc.IsPlayer() && bal < 0 {
			return Transaction{}, ErrInsufficientFunds
		}
	}
	for acc, bal := range next {
		s.balances[acc] = bal
	}
	s.seq++
	tx.ID = fmt.Sprintf("tx_%d", s.seq)
	tx.CreatedAt = s.now().UTC()
	s.txs[tx.ID] = tx
	s.byKey[tx.IdempotencyKey] = tx.ID
	if tx.RollbackOf != "" {
		s.rolledBack[tx.RollbackOf] = tx.ID
	}
	return tx, nil
}

func (s *MemoryStore) Get(id string) (Transaction, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	tx, ok := s.txs[id]
	if !ok {
		return Transaction{}, ErrNotFound
	}
	return tx, nil
}

func (s *MemoryStore) GetByKey(key string) (Transaction, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	id, ok := s.byKey[key]
	if !ok {
		return Transaction{}, ErrNotFound
	}
	return s.txs[id], nil
}

func (s *MemoryStore) Balance(acc AccountID) int64 {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.balances[acc]
}

func (s *MemoryStore) Accounts(prefix string) map[AccountID]int64 {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := map[AccountID]int64{}
	for a, b := range s.balances {
		if strings.HasPrefix(string(a), prefix) {
			out[a] = b
		}
	}
	return out
}
