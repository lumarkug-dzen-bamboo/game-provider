package httpapi

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/lumarkug-dzen-bamboo/game-provider/services/game-gateway/internal/aggregator"
	"github.com/lumarkug-dzen-bamboo/game-provider/services/game-gateway/internal/walletclient"
)

// fakeWallet keeps a single real balance and remembers ops by key.
type fakeWallet struct {
	bal  int64
	ops  map[string]int64
	done map[string]bool
}

func (f *fakeWallet) Balance(context.Context, string, string) (walletclient.Balance, error) {
	return walletclient.Balance{Currency: "EUR", Real: f.bal}, nil
}
func (f *fakeWallet) Bet(_ context.Context, k, _, _ string, a int64, _ map[string]string) (walletclient.OpResult, error) {
	if _, ok := f.ops[k]; ok {
		return walletclient.OpResult{TxID: k}, nil
	}
	if a > f.bal {
		return walletclient.OpResult{}, walletclient.ErrInsufficientFunds
	}
	f.bal -= a
	f.ops[k] = -a
	return walletclient.OpResult{TxID: k}, nil
}
func (f *fakeWallet) Win(_ context.Context, k, _, _ string, a int64, _ map[string]string) (walletclient.OpResult, error) {
	if _, ok := f.ops[k]; !ok {
		f.bal += a
		f.ops[k] = a
	}
	return walletclient.OpResult{TxID: k}, nil
}
func (f *fakeWallet) RollbackByKey(_ context.Context, k, orig string) (string, error) {
	a, ok := f.ops[orig]
	if !ok {
		return "", walletclient.ErrNotFound
	}
	if !f.done[orig] {
		f.bal -= a
		f.done[orig] = true
	}
	return k, nil
}

func TestGenericCallbacks(t *testing.T) {
	secret := []byte("s3cret")
	w := &fakeWallet{bal: 1000, ops: map[string]int64{}, done: map[string]bool{}}
	h := New(w, slog.New(slog.NewTextHandler(io.Discard, nil)), &aggregator.Generic{Secret: secret})

	call := func(body string, sign bool) (int, map[string]any) {
		req := httptest.NewRequest(http.MethodPost, "/callbacks/generic", strings.NewReader(body))
		if sign {
			m := hmac.New(sha256.New, secret)
			m.Write([]byte(body))
			req.Header.Set("X-Signature", hex.EncodeToString(m.Sum(nil)))
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		var out map[string]any
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		return rec.Code, out
	}

	if code, _ := call(`{"action":"bet","player_id":"1","currency":"EUR","amount":100,"transaction_id":"t1"}`, false); code != http.StatusForbidden {
		t.Fatalf("unsigned callback: want 403, got %d", code)
	}
	_, out := call(`{"action":"bet","player_id":"1","currency":"EUR","amount":100,"transaction_id":"t1"}`, true)
	if out["status"] != "OK" || out["balance"].(float64) != 900 {
		t.Fatalf("bet: %v", out)
	}
	// Retry of the same bet must not double-charge.
	_, out = call(`{"action":"bet","player_id":"1","currency":"EUR","amount":100,"transaction_id":"t1"}`, true)
	if out["balance"].(float64) != 900 {
		t.Fatalf("retried bet charged twice: %v", out)
	}
	_, out = call(`{"action":"bet","player_id":"1","currency":"EUR","amount":5000,"transaction_id":"t2"}`, true)
	if out["status"] != "insufficient_funds" {
		t.Fatalf("overdraw: %v", out)
	}
	_, out = call(`{"action":"rollback","player_id":"1","currency":"EUR","transaction_id":"r1","reference_transaction_id":"t1"}`, true)
	if out["status"] != "OK" || out["balance"].(float64) != 1000 {
		t.Fatalf("rollback: %v", out)
	}
	_, out = call(`{"action":"rollback","player_id":"1","currency":"EUR","transaction_id":"r2","reference_transaction_id":"never-seen"}`, true)
	if out["status"] != "OK" {
		t.Fatalf("rollback of unknown bet should be OK: %v", out)
	}
}
