package aggregator

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
)

// Generic is a reference adapter for a seamless-wallet aggregator that signs
// JSON callbacks with HMAC-SHA256 in the X-Signature header. Real aggregator
// adapters copy this file and map their own field names and error codes.
type Generic struct {
	Secret    []byte
	LaunchAPI string // base URL of the aggregator launch endpoint
}

func (g *Generic) Name() string { return "generic" }

func (g *Generic) Verify(r *http.Request, body []byte) error {
	want := hmac.New(sha256.New, g.Secret)
	want.Write(body)
	got, err := hex.DecodeString(r.Header.Get("X-Signature"))
	if err != nil || !hmac.Equal(got, want.Sum(nil)) {
		return ErrBadSignature
	}
	return nil
}

type genericPayload struct {
	Action        string `json:"action"`
	PlayerID      string `json:"player_id"`
	SessionID     string `json:"session_id"`
	Currency      string `json:"currency"`
	Amount        int64  `json:"amount"`
	GameID        string `json:"game_id"`
	RoundID       string `json:"round_id"`
	TransactionID string `json:"transaction_id"`
	RefTxID       string `json:"reference_transaction_id"`
}

func (g *Generic) Parse(body []byte) (Callback, error) {
	var p genericPayload
	if err := json.Unmarshal(body, &p); err != nil {
		return Callback{}, err
	}
	cb := Callback{
		Action: Action(p.Action), PlayerID: p.PlayerID, SessionID: p.SessionID,
		Currency: p.Currency, Amount: p.Amount, GameID: p.GameID, RoundID: p.RoundID,
		ProviderTx: p.TransactionID, RefTx: p.RefTxID,
	}
	switch cb.Action {
	case ActionBalance:
	case ActionBet, ActionWin:
		if cb.ProviderTx == "" {
			return Callback{}, errors.New("generic: transaction_id required")
		}
	case ActionRollback:
		if cb.ProviderTx == "" || cb.RefTx == "" {
			return Callback{}, errors.New("generic: transaction ids required")
		}
	default:
		return Callback{}, errors.New("generic: unknown action")
	}
	if cb.PlayerID == "" || cb.Currency == "" {
		return Callback{}, errors.New("generic: player_id and currency required")
	}
	return cb, nil
}

func (g *Generic) Render(w http.ResponseWriter, _ Callback, res Result) {
	w.Header().Set("Content-Type", "application/json")
	status := "OK"
	if res.Err != "" {
		status = res.Err
	}
	_ = json.NewEncoder(w).Encode(map[string]any{
		"status": status, "balance": res.Balance, "currency": res.Currency, "transaction_id": res.TxID,
	})
}

func (g *Generic) LaunchURL(_ context.Context, req LaunchRequest) (string, error) {
	// Placeholder: real adapters POST to the aggregator and return its URL.
	q := url.Values{
		"game": {req.GameID}, "session": {req.SessionID}, "currency": {req.Currency},
		"lang": {req.Language}, "return_url": {req.ReturnURL},
	}
	if req.Demo {
		q.Set("demo", "1")
	}
	return g.LaunchAPI + "/launch?" + q.Encode(), nil
}
