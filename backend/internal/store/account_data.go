package store

import (
	"strings"
	"sync"
)

type SavedAddress struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Phone   string `json:"phone"`
	Address string `json:"address"`
	Default bool   `json:"default"`
}

type CartLine struct {
	ProductID string `json:"productId"`
	Qty       int    `json:"qty"`
}

type Notice struct {
	ID        string `json:"id"`
	TitleZh   string `json:"titleZh"`
	TitleEn   string `json:"titleEn"`
	TitleVi   string `json:"titleVi"`
	BodyZh    string `json:"bodyZh"`
	BodyEn    string `json:"bodyEn"`
	BodyVi    string `json:"bodyVi"`
	Link      string `json:"link"`
	Read      bool   `json:"read"`
	CreatedAt string `json:"createdAt"`
}

type NamedRef struct {
	ProductID string `json:"productId"`
	Name      string `json:"name"`
	Qty       int    `json:"qty,omitempty"`
}

type CustomerActivity struct {
	Addresses []SavedAddress `json:"addresses"`
	Favorites []NamedRef     `json:"favorites"`
	Cart      []NamedRef     `json:"cart"`
	Notices   []Notice       `json:"notices"`
}

type memoryBook struct {
	addresses []SavedAddress
	favorites []string
	cart      []CartLine
	notices   []Notice
	nextAddr  int64
}

var (
	bookMu   sync.Mutex
	memBooks = map[int64]*memoryBook{}
)

func memoryBookOf(userID int64) memoryBook {
	bookMu.Lock()
	defer bookMu.Unlock()
	book := memBooks[userID]
	if book == nil {
		return memoryBook{}
	}
	return *book
}

func ensureMemoryBook(userID int64) *memoryBook {
	book := memBooks[userID]
	if book == nil {
		book = &memoryBook{}
		memBooks[userID] = book
	}
	return book
}

func uniqueIDs(ids []string, limit int) []string {
	out := make([]string, 0, len(ids))
	seen := map[string]struct{}{}
	for _, id := range ids {
		id = strings.TrimSpace(id)
		if id == "" || len(id) > 40 {
			continue
		}
		if _, ok := seen[id]; ok {
			continue
		}
		seen[id] = struct{}{}
		out = append(out, id)
		if len(out) >= limit {
			break
		}
	}
	return out
}

func normalizeCart(lines []CartLine) []CartLine {
	out := make([]CartLine, 0, len(lines))
	seen := map[string]int{}
	for _, line := range lines {
		id := strings.TrimSpace(line.ProductID)
		if id == "" || len(id) > 40 || line.Qty < 1 {
			continue
		}
		qty := line.Qty
		if qty > 99 {
			qty = 99
		}
		if index, ok := seen[id]; ok {
			next := out[index].Qty + qty
			if next > 99 {
				next = 99
			}
			out[index].Qty = next
			continue
		}
		seen[id] = len(out)
		out = append(out, CartLine{ProductID: id, Qty: qty})
		if len(out) >= 100 {
			break
		}
	}
	return out
}

func boolToInt(value bool) int {
	if value {
		return 1
	}
	return 0
}
