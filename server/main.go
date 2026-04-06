package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"
)

type detectRequest struct {
	Text string `json:"text"`
}

type detectResponse struct {
	AIProbability float64 `json:"aiProbability"`
	Cached        bool    `json:"cached"`
}

type errorResponse struct {
	Error string `json:"error"`
}

func main() {
	var tokenFlag string
	flag.StringVar(&tokenFlag, "token", "", "Hugging Face API token (overrides config/env)")
	flag.Parse()

	cfg := loadConfig()
	if tokenFlag != "" {
		cfg.HFToken = tokenFlag
	}

	if cfg.HFToken == "" {
		fmt.Fprintln(os.Stderr, "Error: Hugging Face token required. Set via --token, ANTISLOP_HF_TOKEN env, or ~/.config/antislop/config.json")
		os.Exit(1)
	}

	cache := newLRUCache()
	bucket := newTokenBucket()
	detector := newDetector(cfg.HFToken, cache, bucket)

	mux := http.NewServeMux()
	mux.HandleFunc("/detect", func(w http.ResponseWriter, r *http.Request) {
		handleDetect(w, r, detector)
	})
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		fmt.Fprintln(w, `{"status":"ok"}`)
	})

	addr := fmt.Sprintf("127.0.0.1:%d", cfg.Port)
	srv := &http.Server{
		Addr:         addr,
		Handler:      corsMiddleware(mux),
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 30 * time.Second,
	}

	// Check port availability
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		log.Fatalf("Cannot bind to %s: %v", addr, err)
	}

	log.Printf("antislop-server listening on %s (threshold: %.0f%%)", addr, cfg.Threshold*100)

	// Graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)

	go func() {
		if err := srv.Serve(ln); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server error: %v", err)
		}
	}()

	<-quit
	log.Println("Shutting down...")
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
}

func handleDetect(w http.ResponseWriter, r *http.Request, d *Detector) {
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.Method != http.MethodPost {
		writeError(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req detectRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if len(req.Text) < 10 {
		writeJSON(w, detectResponse{AIProbability: 0, Cached: false})
		return
	}

	prob, cached, err := d.DetectAI(req.Text)
	if err != nil {
		log.Printf("detection error: %v", err)
		writeError(w, "detection failed: "+err.Error(), http.StatusInternalServerError)
		return
	}

	writeJSON(w, detectResponse{AIProbability: prob, Cached: cached})
}

func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Only allow requests from Chrome extensions and localhost
		origin := r.Header.Get("Origin")
		if origin == "" || isAllowedOrigin(origin) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		}
		next.ServeHTTP(w, r)
	})
}

func isAllowedOrigin(origin string) bool {
	if strings.HasPrefix(origin, "chrome-extension://") {
		return true
	}
	if strings.HasPrefix(origin, "moz-extension://") {
		return true
	}
	if origin == "http://localhost" || origin == "http://127.0.0.1" {
		return true
	}
	return false
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, msg string, code int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(errorResponse{Error: msg})
}
