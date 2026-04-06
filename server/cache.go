package main

import (
	"container/list"
	"crypto/sha256"
	"fmt"
	"sync"
	"time"
)

const (
	cacheMaxEntries = 1000
	cacheTTL        = time.Hour
)

type cacheEntry struct {
	key           string
	aiProbability float64
	insertedAt    time.Time
}

type LRUCache struct {
	mu      sync.RWMutex
	entries map[string]*list.Element
	order   *list.List
}

func newLRUCache() *LRUCache {
	return &LRUCache{
		entries: make(map[string]*list.Element),
		order:   list.New(),
	}
}

func cacheKey(text string) string {
	if len(text) > 512 {
		text = text[:512]
	}
	h := sha256.Sum256([]byte(text))
	return fmt.Sprintf("%x", h)
}

func (c *LRUCache) Get(text string) (float64, bool) {
	key := cacheKey(text)
	c.mu.RLock()
	elem, ok := c.entries[key]
	c.mu.RUnlock()
	if !ok {
		return 0, false
	}

	entry := elem.Value.(*cacheEntry)
	if time.Since(entry.insertedAt) > cacheTTL {
		c.mu.Lock()
		c.order.Remove(elem)
		delete(c.entries, key)
		c.mu.Unlock()
		return 0, false
	}

	// Move to front (most recently used)
	c.mu.Lock()
	c.order.MoveToFront(elem)
	c.mu.Unlock()

	return entry.aiProbability, true
}

func (c *LRUCache) Set(text string, prob float64) {
	key := cacheKey(text)
	c.mu.Lock()
	defer c.mu.Unlock()

	if elem, ok := c.entries[key]; ok {
		c.order.MoveToFront(elem)
		elem.Value.(*cacheEntry).aiProbability = prob
		elem.Value.(*cacheEntry).insertedAt = time.Now()
		return
	}

	// Evict oldest if at capacity
	if c.order.Len() >= cacheMaxEntries {
		oldest := c.order.Back()
		if oldest != nil {
			c.order.Remove(oldest)
			delete(c.entries, oldest.Value.(*cacheEntry).key)
		}
	}

	entry := &cacheEntry{key: key, aiProbability: prob, insertedAt: time.Now()}
	elem := c.order.PushFront(entry)
	c.entries[key] = elem
}
