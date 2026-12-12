package httpapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/lumarkug-dzen-bamboo/game-provider/services/wallet/internal/ledger"
)

func TestDepositBetRollbackOverHTTP(t *testing.T) {
	h := New(ledger.NewWallet(ledger.NewMemoryStore()))
	post := func(path, body string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, path, strings.NewReader(body)))
		return rec
	}
	if r := post("/v1/deposits", `{"idempotency_key":"d1","player_id":"7","currency":"USDT","amount":5000000,"psp":"crypto"}`); r.Code != 200 {
		t.Fatalf("deposit: %d %s", r.Code, r.Body)
	}
	if r := post("/v1/bets", `{"idempotency_key":"agg:x:b1","player_id":"7","currency":"USDT","amount":9000000}`); r.Code != http.StatusUnprocessableEntity {
		t.Fatalf("overdraw bet: want 422, got %d", r.Code)
	}
	if r := post("/v1/bets", `{"idempotency_key":"agg:x:b2","player_id":"7","currency":"USDT","amount":1000000}`); r.Code != 200 {
		t.Fatalf("bet: %d %s", r.Code, r.Body)
	}
	if r := post("/v1/rollbacks", `{"idempotency_key":"agg:x:rb2","original_idempotency_key":"agg:x:b2"}`); r.Code != 200 {
		t.Fatalf("rollback: %d %s", r.Code, r.Body)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/v1/players/7/balances/USDT", nil))
	if !strings.Contains(rec.Body.String(), `"real":5000000`) {
		t.Fatalf("balance: %s", rec.Body)
	}
}
