package main

import (
	"sync"
	"time"
)

const (
	bucketCapacity  = 5
	refillInterval  = 200 * time.Millisecond // 1 token per 200ms = 5 req/sec max
)

type TokenBucket struct {
	mu     sync.Mutex
	tokens int
	last   time.Time
}

func newTokenBucket() *TokenBucket {
	return &TokenBucket{
		tokens: bucketCapacity,
		last:   time.Now(),
	}
}

// Wait blocks until a token is available, then consumes one.
func (tb *TokenBucket) Wait() {
	for {
		tb.mu.Lock()
		now := time.Now()
		elapsed := now.Sub(tb.last)
		refilled := int(elapsed / refillInterval)
		if refilled > 0 {
			tb.tokens += refilled
			if tb.tokens > bucketCapacity {
				tb.tokens = bucketCapacity
			}
			tb.last = tb.last.Add(time.Duration(refilled) * refillInterval)
		}
		if tb.tokens > 0 {
			tb.tokens--
			tb.mu.Unlock()
			return
		}
		tb.mu.Unlock()
		time.Sleep(refillInterval)
	}
}
