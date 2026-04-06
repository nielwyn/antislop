package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strconv"
)

type Config struct {
	HFToken   string  `json:"hf_token"`
	Port      int     `json:"port"`
	Threshold float64 `json:"threshold"`
}

func defaultConfig() Config {
	return Config{
		Port:      7749,
		Threshold: 0.75,
	}
}

func loadConfig() Config {
	cfg := defaultConfig()

	// Try loading from ~/.config/antislop/config.json
	home, err := os.UserHomeDir()
	if err == nil {
		path := filepath.Join(home, ".config", "antislop", "config.json")
		if data, err := os.ReadFile(path); err == nil {
			_ = json.Unmarshal(data, &cfg)
		}
	}

	// Env vars override file config
	if v := os.Getenv("ANTISLOP_HF_TOKEN"); v != "" {
		cfg.HFToken = v
	}
	if v := os.Getenv("ANTISLOP_PORT"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			cfg.Port = n
		}
	}
	if v := os.Getenv("ANTISLOP_THRESHOLD"); v != "" {
		if f, err := strconv.ParseFloat(v, 64); err == nil {
			cfg.Threshold = f
		}
	}

	return cfg
}
