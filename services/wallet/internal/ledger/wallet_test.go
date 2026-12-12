package ledger

import (
	"errors"
	"sync"
	"testing"
)

func newWallet() (*Wallet, *MemoryStore) {
	s := NewMemoryStore()
	return NewWallet(s), s
}

func TestDepositBetWinKeepsBooksBalanced(t *testing.T) {
	ok := okFn(t)
	w, s := newWallet()
	const p, c = "42", Currency("EUR")
	ok(w.Deposit("dep-1", p, "psp1", c, 10_000, nil))
	ok(w.Bet("bet-1", p, c, 2_500, nil))
	ok(w.Win("win-1", p, c, 5_000, nil))

	if got := w.Balance(p, c).Real; got != 12_500 {
		t.Fatalf("real balance = %d, want 12500", got)
	}
	var sum int64
	for _, b := range s.Accounts("") {
		sum += b
	}
	if sum != 0 {
		t.Fatalf("sum of all accounts = %d, want 0", sum)
	}
	if got := w.PlayerLiabilities(c); got != 12_500 {
		t.Fatalf("player liabilities = %d, want 12500", got)
	}
}

func TestIdempotentRetryReturnsSameTx(t *testing.T) {
	ok := okFn(t)
	w, _ := newWallet()
	a := ok(w.Deposit("dep-1", "1", "psp1", "USDT", 1_000_000, nil))
	b := ok(w.Deposit("dep-1", "1", "psp1", "USDT", 1_000_000, nil))
	if a.ID != b.ID {
		t.Fatalf("retry created a new tx: %s vs %s", a.ID, b.ID)
	}
	if got := w.Balance("1", "USDT").Real; got != 1_000_000 {
		t.Fatalf("balance = %d, want 1000000", got)
	}
	if _, err := w.Deposit("dep-1", "1", "psp1", "USDT", 5, nil); !errors.Is(err, ErrIdempotencyConflict) {
		t.Fatalf("want ErrIdempotencyConflict, got %v", err)
	}
}

func TestBetCannotOverdraw(t *testing.T) {
	ok := okFn(t)
	w, _ := newWallet()
	ok(w.Deposit("d", "1", "psp1", "EUR", 100, nil))
	if _, err := w.Bet("b", "1", "EUR", 101, nil); !errors.Is(err, ErrInsufficientFunds) {
		t.Fatalf("want ErrInsufficientFunds, got %v", err)
	}
}

func TestBetUsesRealThenBonus(t *testing.T) {
	ok := okFn(t)
	w, _ := newWallet()
	ok(w.Deposit("d", "1", "psp1", "EUR", 100, nil))
	ok(w.GrantBonus("g", "1", "EUR", 500, nil))
	ok(w.Bet("b", "1", "EUR", 300, nil))
	if b := w.Balance("1", "EUR"); b.Real != 0 || b.Bonus != 300 {
		t.Fatalf("balance = %+v, want real 0 bonus 300", b)
	}
}

func TestRollbackOnce(t *testing.T) {
	ok := okFn(t)
	w, _ := newWallet()
	ok(w.Deposit("d", "1", "psp1", "EUR", 1_000, nil))
	bet := ok(w.Bet("b", "1", "EUR", 400, nil))
	ok(w.Rollback("rb-1", bet.ID, nil))
	if got := w.Balance("1", "EUR").Real; got != 1_000 {
		t.Fatalf("balance after rollback = %d, want 1000", got)
	}
	// Same key: idempotent. New key: rejected.
	ok(w.Rollback("rb-1", bet.ID, nil))
	if _, err := w.Rollback("rb-2", bet.ID, nil); !errors.Is(err, ErrAlreadyRolledBack) {
		t.Fatalf("want ErrAlreadyRolledBack, got %v", err)
	}
}

func TestConcurrentBetsNeverOverdraw(t *testing.T) {
	ok := okFn(t)
	w, _ := newWallet()
	ok(w.Deposit("d", "1", "psp1", "EUR", 1_000, nil))
	var wg sync.WaitGroup
	for i := 0; i < 50; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			_, _ = w.Bet("b-"+string(rune('A'+i)), "1", "EUR", 100, nil)
		}(i)
	}
	wg.Wait()
	if got := w.Balance("1", "EUR").Real; got != 0 {
		t.Fatalf("balance = %d, want 0", got)
	}
}

func TestUnbalancedTxRejected(t *testing.T) {
	s := NewMemoryStore()
	_, err := s.Apply(Transaction{IdempotencyKey: "x", Type: TxAdjustment, Entries: []Entry{
		{HouseGame("EUR"), "EUR", 10}, {PlayerReal("1", "EUR"), "EUR", 5},
	}})
	if !errors.Is(err, ErrUnbalanced) {
		t.Fatalf("want ErrUnbalanced, got %v", err)
	}
}

func okFn(t *testing.T) func(Transaction, error) Transaction {
	return func(tx Transaction, err error) Transaction {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
		return tx
	}
}
