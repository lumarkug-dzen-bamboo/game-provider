// Package walletclient talks to the wallet service's internal HTTP API.
package walletclient

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
)

var (
	ErrInsufficientFunds = errors.New("wallet: insufficient funds")
	ErrNotFound          = errors.New("wallet: not found")
)

type Balance struct {
	Currency string `json:"currency"`
	Real     int64  `json:"real"`
	Bonus    int64  `json:"bonus"`
}

func (b Balance) Total() int64 { return b.Real + b.Bonus }

type OpResult struct {
	TxID    string
	Balance Balance
}

// Wallet is the subset of the wallet API the gateway uses. Tests use a fake.
type Wallet interface {
	Balance(ctx context.Context, playerID, currency string) (Balance, error)
	Bet(ctx context.Context, key, playerID, currency string, amount int64, meta map[string]string) (OpResult, error)
	Win(ctx context.Context, key, playerID, currency string, amount int64, meta map[string]string) (OpResult, error)
	RollbackByKey(ctx context.Context, key, originalKey string) (string, error)
}

type HTTP struct {
	BaseURL string
	Client  *http.Client
}

func (h *HTTP) Balance(ctx context.Context, playerID, currency string) (Balance, error) {
	var b Balance
	err := h.do(ctx, http.MethodGet, "/v1/players/"+url.PathEscape(playerID)+"/balances/"+url.PathEscape(currency), nil, &b)
	return b, err
}

func (h *HTTP) op(ctx context.Context, path, key, playerID, currency string, amount int64, meta map[string]string) (OpResult, error) {
	var out struct {
		Transaction struct {
			ID string `json:"id"`
		} `json:"transaction"`
		Balance Balance `json:"balance"`
	}
	err := h.do(ctx, http.MethodPost, path, map[string]any{
		"idempotency_key": key, "player_id": playerID, "currency": currency, "amount": amount, "meta": meta,
	}, &out)
	return OpResult{TxID: out.Transaction.ID, Balance: out.Balance}, err
}

func (h *HTTP) Bet(ctx context.Context, key, p, c string, a int64, m map[string]string) (OpResult, error) {
	return h.op(ctx, "/v1/bets", key, p, c, a, m)
}

func (h *HTTP) Win(ctx context.Context, key, p, c string, a int64, m map[string]string) (OpResult, error) {
	return h.op(ctx, "/v1/wins", key, p, c, a, m)
}

func (h *HTTP) RollbackByKey(ctx context.Context, key, originalKey string) (string, error) {
	var out struct {
		Transaction struct {
			ID string `json:"id"`
		} `json:"transaction"`
	}
	err := h.do(ctx, http.MethodPost, "/v1/rollbacks", map[string]any{
		"idempotency_key": key, "original_idempotency_key": originalKey,
	}, &out)
	return out.Transaction.ID, err
}

func (h *HTTP) do(ctx context.Context, method, path string, body, out any) error {
	var rdr *bytes.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return err
		}
		rdr = bytes.NewReader(b)
	} else {
		rdr = bytes.NewReader(nil)
	}
	req, err := http.NewRequestWithContext(ctx, method, h.BaseURL+path, rdr)
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	c := h.Client
	if c == nil {
		c = http.DefaultClient
	}
	resp, err := c.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	switch resp.StatusCode {
	case http.StatusOK:
		return json.NewDecoder(resp.Body).Decode(out)
	case http.StatusUnprocessableEntity:
		return ErrInsufficientFunds
	case http.StatusNotFound:
		return ErrNotFound
	default:
		return fmt.Errorf("wallet: unexpected status %d", resp.StatusCode)
	}
}
