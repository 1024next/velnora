package store

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"strings"
)

func clone[T any](value T) T {
	data, err := json.Marshal(value)
	if err != nil {
		var zero T
		return zero
	}
	var out T
	if err := json.Unmarshal(data, &out); err != nil {
		var zero T
		return zero
	}
	return out
}

func newID(prefix string, upper bool) string {
	buf := make([]byte, 3)
	_, _ = rand.Read(buf)
	encoded := hex.EncodeToString(buf)
	if upper {
		encoded = strings.ToUpper(encoded)
	}
	return prefix + "-" + encoded
}

func validID(id string) bool {
	if len(id) < 2 || len(id) > 40 {
		return false
	}
	for _, char := range id {
		if (char < 'a' || char > 'z') && (char < '0' || char > '9') && char != '-' {
			return false
		}
	}
	return true
}

func digits(value string) int {
	count := 0
	for _, char := range value {
		if char >= '0' && char <= '9' {
			count++
		}
	}
	return count
}

func sqlPlaceholders(count int) string {
	if count <= 0 {
		return ""
	}
	return strings.TrimSuffix(strings.Repeat("?,", count), ",")
}
