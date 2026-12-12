// Command game-gateway receives callbacks from game aggregators and books
// bets/wins/rollbacks in the wallet.
package main

import (
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/lumarkug-dzen-bamboo/game-provider/services/game-gateway/internal/aggregator"
	"github.com/lumarkug-dzen-bamboo/game-provider/services/game-gateway/internal/httpapi"
	"github.com/lumarkug-dzen-bamboo/game-provider/services/game-gateway/internal/walletclient"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	secret := os.Getenv("GENERIC_AGGREGATOR_SECRET")
	if secret == "" {
		log.Error("GENERIC_AGGREGATOR_SECRET is required")
		os.Exit(1)
	}
	wallet := &walletclient.HTTP{
		BaseURL: envOr("WALLET_URL", "http://localhost:8081"),
		Client:  &http.Client{Timeout: 3 * time.Second},
	}
	adapters := []aggregator.Adapter{
		&aggregator.Generic{Secret: []byte(secret), LaunchAPI: envOr("GENERIC_AGGREGATOR_URL", "https://aggregator.example")},
		// Add real aggregator adapters here once contracts are signed.
	}
	addr := envOr("GATEWAY_ADDR", ":8082")
	srv := &http.Server{Addr: addr, Handler: httpapi.New(wallet, log, adapters...), ReadHeaderTimeout: 5 * time.Second}
	log.Info("game-gateway listening", "addr", addr)
	if err := srv.ListenAndServe(); err != nil {
		log.Error("game-gateway stopped", "err", err)
		os.Exit(1)
	}
}

func envOr(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}
