// Command wallet runs the wallet/ledger service.
//
// Today it uses the in-memory store (local dev and tests). The PostgreSQL
// store will implement ledger.Store on top of migrations/0001_ledger.sql.
package main

import (
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/lumarkug-dzen-bamboo/game-provider/services/wallet/internal/httpapi"
	"github.com/lumarkug-dzen-bamboo/game-provider/services/wallet/internal/ledger"
)

func main() {
	addr := envOr("WALLET_ADDR", ":8081")
	w := ledger.NewWallet(ledger.NewMemoryStore())
	srv := &http.Server{
		Addr:              addr,
		Handler:           httpapi.New(w),
		ReadHeaderTimeout: 5 * time.Second,
	}
	slog.Info("wallet listening", "addr", addr, "store", "memory")
	if err := srv.ListenAndServe(); err != nil {
		slog.Error("wallet stopped", "err", err)
		os.Exit(1)
	}
}

func envOr(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}
