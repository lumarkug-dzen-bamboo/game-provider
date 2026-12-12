package ledger

import (
	"errors"
	"sync"
)

// Wallet exposes business operations on top of the double-entry Store.
// Callers (game-gateway, payments, bonus, affiliates) never build entries
// themselves; they call these methods with an idempotency key.
type Wallet struct {
	store Store
	// betMu serialises the real/bonus split decision. With PostgreSQL this is
	// replaced by SELECT ... FOR UPDATE on the player's balance rows.
	betMu sync.Mutex
}

func NewWallet(s Store) *Wallet { return &Wallet{store: s} }

type Balance struct {
	Currency Currency `json:"currency"`
	Real     int64    `json:"real"`
	Bonus    int64    `json:"bonus"`
}

func (w *Wallet) Balance(playerID string, c Currency) Balance {
	return Balance{
		Currency: c,
		Real:     w.store.Balance(PlayerReal(playerID, c)),
		Bonus:    w.store.Balance(PlayerBonus(playerID, c)),
	}
}

func positive(amount int64) error {
	if amount <= 0 {
		return errors.New("ledger: amount must be positive")
	}
	return nil
}

// Deposit credits a player after a PSP confirmed the payment.
func (w *Wallet) Deposit(key, playerID, psp string, c Currency, amount int64, meta map[string]string) (Transaction, error) {
	if err := positive(amount); err != nil {
		return Transaction{}, err
	}
	return w.store.Apply(Transaction{
		IdempotencyKey: key, Type: TxDeposit, Meta: meta,
		Entries: []Entry{
			{PSPClearing(psp, c), c, -amount},
			{PlayerReal(playerID, c), c, amount},
		},
	})
}

// Withdraw reserves money for payout. Approval workflow lives in payments;
// the wallet only moves the funds into the PSP clearing account.
func (w *Wallet) Withdraw(key, playerID, psp string, c Currency, amount int64, meta map[string]string) (Transaction, error) {
	if err := positive(amount); err != nil {
		return Transaction{}, err
	}
	return w.store.Apply(Transaction{
		IdempotencyKey: key, Type: TxWithdrawal, Meta: meta,
		Entries: []Entry{
			{PlayerReal(playerID, c), c, -amount},
			{PSPClearing(psp, c), c, amount},
		},
	})
}

// Bet debits real money first, then bonus money.
func (w *Wallet) Bet(key, playerID string, c Currency, amount int64, meta map[string]string) (Transaction, error) {
	if err := positive(amount); err != nil {
		return Transaction{}, err
	}
	w.betMu.Lock()
	defer w.betMu.Unlock()
	real := w.store.Balance(PlayerReal(playerID, c))
	fromReal := min(real, amount)
	fromBonus := amount - fromReal
	entries := []Entry{{HouseGame(c), c, amount}}
	if fromReal > 0 {
		entries = append(entries, Entry{PlayerReal(playerID, c), c, -fromReal})
	}
	if fromBonus > 0 {
		entries = append(entries, Entry{PlayerBonus(playerID, c), c, -fromBonus})
	}
	return w.store.Apply(Transaction{IdempotencyKey: key, Type: TxBet, Entries: entries, Meta: meta})
}

// Win credits real money. Wins on bonus-funded bets are routed by the bonus
// module (wagering rules) in a later iteration.
func (w *Wallet) Win(key, playerID string, c Currency, amount int64, meta map[string]string) (Transaction, error) {
	if err := positive(amount); err != nil {
		return Transaction{}, err
	}
	return w.store.Apply(Transaction{
		IdempotencyKey: key, Type: TxWin, Meta: meta,
		Entries: []Entry{
			{HouseGame(c), c, -amount},
			{PlayerReal(playerID, c), c, amount},
		},
	})
}

// GrantBonus credits bonus money funded from the bonus expense account.
func (w *Wallet) GrantBonus(key, playerID string, c Currency, amount int64, meta map[string]string) (Transaction, error) {
	if err := positive(amount); err != nil {
		return Transaction{}, err
	}
	return w.store.Apply(Transaction{
		IdempotencyKey: key, Type: TxBonusGrant, Meta: meta,
		Entries: []Entry{
			{HouseBonusExpense(c), c, -amount},
			{PlayerBonus(playerID, c), c, amount},
		},
	})
}

// Rollback reverses a previous transaction exactly (e.g. a game provider
// cancels a bet). A transaction can be rolled back once.
func (w *Wallet) Rollback(key, txID string, meta map[string]string) (Transaction, error) {
	orig, err := w.store.Get(txID)
	if err != nil {
		return Transaction{}, err
	}
	rev := make([]Entry, len(orig.Entries))
	for i, e := range orig.Entries {
		rev[i] = Entry{e.Account, e.Currency, -e.Amount}
	}
	return w.store.Apply(Transaction{
		IdempotencyKey: key, Type: TxRollback, RollbackOf: txID, Entries: rev, Meta: meta,
	})
}

// RollbackByKey reverses the transaction created with originalKey. Game
// aggregators cancel bets by their own transaction id, which the gateway uses
// as the idempotency key, so the gateway can stay stateless.
func (w *Wallet) RollbackByKey(key, originalKey string, meta map[string]string) (Transaction, error) {
	orig, err := w.store.GetByKey(originalKey)
	if err != nil {
		return Transaction{}, err
	}
	return w.Rollback(key, orig.ID, meta)
}

// PlayerLiabilities sums all player balances in a currency. Finance reconciles
// this figure daily against the segregated player-funds bank/crypto wallets.
func (w *Wallet) PlayerLiabilities(c Currency) int64 {
	var total int64
	suffix := ":" + string(c)
	for acc, bal := range w.store.Accounts("player:") {
		if len(acc) > len(suffix) && string(acc[len(acc)-len(suffix):]) == suffix {
			total += bal
		}
	}
	return total
}
