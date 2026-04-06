package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

const hfEndpoint = "https://api-inference.huggingface.co/models/desklib/ai-text-detector-v1.01"

type hfRequest struct {
	Inputs string `json:"inputs"`
}

// HF returns a list of label/score pairs, e.g.:
// [[{"label":"AI","score":0.97},{"label":"Human","score":0.03}]]
type hfLabelScore struct {
	Label string  `json:"label"`
	Score float64 `json:"score"`
}

type Detector struct {
	token  string
	client *http.Client
	cache  *LRUCache
	bucket *TokenBucket
}

func newDetector(token string, cache *LRUCache, bucket *TokenBucket) *Detector {
	return &Detector{
		token:  token,
		client: &http.Client{Timeout: 10 * time.Second},
		cache:  cache,
		bucket: bucket,
	}
}

// DetectAI returns the AI probability (0.0–1.0) for the given text.
func (d *Detector) DetectAI(text string) (prob float64, cached bool, err error) {
	if len(text) > 512 {
		text = text[:512]
	}

	if p, ok := d.cache.Get(text); ok {
		return p, true, nil
	}

	d.bucket.Wait()

	prob, err = d.callHF(text)
	if err != nil {
		return 0, false, err
	}

	d.cache.Set(text, prob)
	return prob, false, nil
}

func (d *Detector) callHF(text string) (float64, error) {
	body, _ := json.Marshal(hfRequest{Inputs: text})

	req, err := http.NewRequest(http.MethodPost, hfEndpoint, bytes.NewReader(body))
	if err != nil {
		return 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+d.token)

	resp, err := d.client.Do(req)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()

	// 503 means model is loading — retry once after a short wait
	if resp.StatusCode == http.StatusServiceUnavailable {
		time.Sleep(2 * time.Second)
		resp.Body.Close()

		req2, _ := http.NewRequest(http.MethodPost, hfEndpoint, bytes.NewReader(body))
		req2.Header.Set("Content-Type", "application/json")
		req2.Header.Set("Authorization", "Bearer "+d.token)

		resp, err = d.client.Do(req2)
		if err != nil {
			return 0, err
		}
		defer resp.Body.Close()
	}

	if resp.StatusCode != http.StatusOK {
		return 0, fmt.Errorf("HF API returned status %d", resp.StatusCode)
	}

	// Response is a nested array: [[{label, score}, ...]]
	var outer [][]hfLabelScore
	if err := json.NewDecoder(resp.Body).Decode(&outer); err != nil {
		return 0, fmt.Errorf("decoding HF response: %w", err)
	}

	if len(outer) == 0 || len(outer[0]) == 0 {
		return 0, fmt.Errorf("unexpected empty HF response")
	}

	for _, ls := range outer[0] {
		if ls.Label == "AI" {
			return ls.Score, nil
		}
	}

	return 0, fmt.Errorf("AI label not found in HF response")
}
