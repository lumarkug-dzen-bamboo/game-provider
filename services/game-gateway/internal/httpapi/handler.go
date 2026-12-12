// Package httpapi receives seamless-wallet callbacks from game aggregators
// at POST /callbacks/{aggregator} and turns them into wallet operations.
package httpapi

import (
	"errors"
	"io"
	"log/slog"
	"net/http"

	"github.com/lumarkug-dzen-bamboo/game-provider/services/game-gateway/internal/aggregator"
	"github.com/lumarkug-dzen-bamboo/game-provider/services/game-gateway/internal/walletclient"
)

const maxBody = 64 << 10

type Handler struct {
	adapters map[string]aggregator.Adapter
	wallet   walletclient.Wallet
	log      *slog.Logger
}

func New(w walletclient.Wallet, log *slog.Logger, adapters ...aggregator.Adapter) http.Handler {
	h := &Handler{adapters: map[string]aggregator.Adapter{}, wallet: w, log: log}
	for _, a := range adapters {
		h.adapters[a.Name()] = a
	}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(rw http.ResponseWriter, _ *http.Request) { rw.WriteHeader(http.StatusOK) })
	mux.HandleFunc("POST /callbacks/{aggregator}", h.callback)
	return mux
}

// key namespaces provider transaction ids so two aggregators can't collide.
func key(agg, providerTx string) string { return "agg:" + agg + ":" + providerTx }

func (h *Handler) callback(rw http.ResponseWriter, r *http.Request) {
	ad, ok := h.adapters[r.PathValue("aggregator")]
	if !ok {
		http.NotFound(rw, r)
		return
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, maxBody))
	if err != nil {
		http.Error(rw, "read error", http.StatusBadRequest)
		return
	}
	if err := ad.Verify(r, body); err != nil {
		h.log.Warn("callback rejected", "aggregator", ad.Name(), "err", err)
		http.Error(rw, "forbidden", http.StatusForbidden)
		return
	}
	cb, err := ad.Parse(body)
	if err != nil {
		http.Error(rw, "bad request", http.StatusBadRequest)
		return
	}

	ctx := r.Context()
	meta := map[string]string{"aggregator": ad.Name(), "game_id": cb.GameID, "round_id": cb.RoundID, "session_id": cb.SessionID}
	res := aggregator.Result{Currency: cb.Currency}

	switch cb.Action {
	case aggregator.ActionBet:
		var op walletclient.OpResult
		op, err = h.wallet.Bet(ctx, key(ad.Name(), cb.ProviderTx), cb.PlayerID, cb.Currency, cb.Amount, meta)
		res.TxID = op.TxID
	case aggregator.ActionWin:
		var op walletclient.OpResult
		op, err = h.wallet.Win(ctx, key(ad.Name(), cb.ProviderTx), cb.PlayerID, cb.Currency, cb.Amount, meta)
		res.TxID = op.TxID
	case aggregator.ActionRollback:
		res.TxID, err = h.wallet.RollbackByKey(ctx, key(ad.Name(), cb.ProviderTx), key(ad.Name(), cb.RefTx))
		if errors.Is(err, walletclient.ErrNotFound) {
			// Provider cancels a bet we never booked: nothing to reverse.
			err = nil
		}
	}
	switch {
	case errors.Is(err, walletclient.ErrInsufficientFunds):
		res.Err = "insufficient_funds"
	case err != nil:
		h.log.Error("wallet call failed", "aggregator", ad.Name(), "action", cb.Action, "err", err)
		res.Err = "internal"
	}

	bal, berr := h.wallet.Balance(ctx, cb.PlayerID, cb.Currency)
	if berr != nil && res.Err == "" {
		res.Err = "internal"
	}
	res.Balance = bal.Total()
	ad.Render(rw, cb, res)
}
