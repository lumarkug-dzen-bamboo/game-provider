// Package httpapi exposes the wallet over internal HTTP/JSON. It is reachable
// only from inside the cluster (game-gateway, platform-api); never from the
// internet. mTLS / service auth is added with the infra layer.
package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/lumarkug-dzen-bamboo/game-provider/services/wallet/internal/ledger"
)

type Server struct{ w *ledger.Wallet }

func New(w *ledger.Wallet) http.Handler {
	s := &Server{w: w}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(rw http.ResponseWriter, _ *http.Request) { rw.WriteHeader(http.StatusOK) })
	mux.HandleFunc("GET /v1/players/{player}/balances/{currency}", s.balance)
	mux.HandleFunc("POST /v1/deposits", s.op(ledger.TxDeposit))
	mux.HandleFunc("POST /v1/withdrawals", s.op(ledger.TxWithdrawal))
	mux.HandleFunc("POST /v1/bets", s.op(ledger.TxBet))
	mux.HandleFunc("POST /v1/wins", s.op(ledger.TxWin))
	mux.HandleFunc("POST /v1/bonuses", s.op(ledger.TxBonusGrant))
	mux.HandleFunc("POST /v1/rollbacks", s.rollback)
	return mux
}

type opRequest struct {
	IdempotencyKey string            `json:"idempotency_key"`
	PlayerID       string            `json:"player_id"`
	Currency       ledger.Currency   `json:"currency"`
	Amount         int64             `json:"amount"`
	PSP            string            `json:"psp,omitempty"`
	Meta           map[string]string `json:"meta,omitempty"`
}

type opResponse struct {
	Transaction ledger.Transaction `json:"transaction"`
	Balance     ledger.Balance     `json:"balance"`
}

func (s *Server) op(kind ledger.TxType) http.HandlerFunc {
	return func(rw http.ResponseWriter, r *http.Request) {
		var req opRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.PlayerID == "" || req.Currency == "" {
			writeErr(rw, http.StatusBadRequest, "bad_request")
			return
		}
		var (
			tx  ledger.Transaction
			err error
		)
		switch kind {
		case ledger.TxDeposit:
			tx, err = s.w.Deposit(req.IdempotencyKey, req.PlayerID, req.PSP, req.Currency, req.Amount, req.Meta)
		case ledger.TxWithdrawal:
			tx, err = s.w.Withdraw(req.IdempotencyKey, req.PlayerID, req.PSP, req.Currency, req.Amount, req.Meta)
		case ledger.TxBet:
			tx, err = s.w.Bet(req.IdempotencyKey, req.PlayerID, req.Currency, req.Amount, req.Meta)
		case ledger.TxWin:
			tx, err = s.w.Win(req.IdempotencyKey, req.PlayerID, req.Currency, req.Amount, req.Meta)
		case ledger.TxBonusGrant:
			tx, err = s.w.GrantBonus(req.IdempotencyKey, req.PlayerID, req.Currency, req.Amount, req.Meta)
		}
		if err != nil {
			writeLedgerErr(rw, err)
			return
		}
		writeJSON(rw, http.StatusOK, opResponse{tx, s.w.Balance(req.PlayerID, req.Currency)})
	}
}

func (s *Server) rollback(rw http.ResponseWriter, r *http.Request) {
	var req struct {
		IdempotencyKey string            `json:"idempotency_key"`
		TransactionID  string            `json:"transaction_id,omitempty"`
		OriginalKey    string            `json:"original_idempotency_key,omitempty"`
		Meta           map[string]string `json:"meta,omitempty"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(rw, http.StatusBadRequest, "bad_request")
		return
	}
	var (
		tx  ledger.Transaction
		err error
	)
	if req.OriginalKey != "" {
		tx, err = s.w.RollbackByKey(req.IdempotencyKey, req.OriginalKey, req.Meta)
	} else {
		tx, err = s.w.Rollback(req.IdempotencyKey, req.TransactionID, req.Meta)
	}
	if err != nil {
		writeLedgerErr(rw, err)
		return
	}
	writeJSON(rw, http.StatusOK, map[string]any{"transaction": tx})
}

func (s *Server) balance(rw http.ResponseWriter, r *http.Request) {
	writeJSON(rw, http.StatusOK, s.w.Balance(r.PathValue("player"), ledger.Currency(r.PathValue("currency"))))
}

func writeLedgerErr(rw http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, ledger.ErrInsufficientFunds):
		writeErr(rw, http.StatusUnprocessableEntity, "insufficient_funds")
	case errors.Is(err, ledger.ErrIdempotencyConflict):
		writeErr(rw, http.StatusConflict, "idempotency_conflict")
	case errors.Is(err, ledger.ErrAlreadyRolledBack):
		writeErr(rw, http.StatusConflict, "already_rolled_back")
	case errors.Is(err, ledger.ErrNotFound):
		writeErr(rw, http.StatusNotFound, "transaction_not_found")
	default:
		writeErr(rw, http.StatusBadRequest, "invalid_transaction")
	}
}

func writeErr(rw http.ResponseWriter, status int, code string) {
	writeJSON(rw, status, map[string]string{"error": code})
}

func writeJSON(rw http.ResponseWriter, status int, v any) {
	rw.Header().Set("Content-Type", "application/json")
	rw.WriteHeader(status)
	_ = json.NewEncoder(rw).Encode(v)
}
