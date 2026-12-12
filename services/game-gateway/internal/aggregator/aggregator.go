// Package aggregator defines the single adapter interface every game
// aggregator (SoftSwiss, Slotegrator, BetConstruct, Hub88, ...) or direct
// provider (Pragmatic, Evolution, ...) implements. The rest of the platform
// only sees normalised Callbacks.
package aggregator

import (
	"context"
	"errors"
	"net/http"
)

type Action string

const (
	ActionBalance  Action = "balance"
	ActionBet      Action = "bet"
	ActionWin      Action = "win"
	ActionRollback Action = "rollback"
)

var ErrBadSignature = errors.New("aggregator: bad signature")

// Callback is a provider request translated into platform terms.
type Callback struct {
	Action     Action
	PlayerID   string
	SessionID  string
	Currency   string
	Amount     int64 // minor units
	GameID     string
	RoundID    string
	ProviderTx string // provider's transaction id; becomes the wallet idempotency key
	RefTx      string // for rollbacks: provider id of the transaction being cancelled
}

// Result is what the platform answers; adapters render it in provider format.
type Result struct {
	Balance  int64
	Currency string
	TxID     string
	Err      string // "" | insufficient_funds | not_found | internal
}

// LaunchRequest asks the aggregator for a game URL for a player session.
type LaunchRequest struct {
	PlayerID, SessionID, GameID, Currency, Language, Country string
	ReturnURL                                                string
	Demo                                                     bool
}

type Adapter interface {
	Name() string
	// Verify authenticates a callback (HMAC, IP allow-list, etc.).
	Verify(r *http.Request, body []byte) error
	Parse(body []byte) (Callback, error)
	Render(w http.ResponseWriter, cb Callback, res Result)
	// LaunchURL calls the aggregator's game-launch API.
	LaunchURL(ctx context.Context, req LaunchRequest) (string, error)
}
