package httpapi

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"strings"
	"time"
)

const ipLocationPrivate = "private"

func lookupIPLocation(ctx context.Context, ip string) string {
	parsed := net.ParseIP(strings.TrimSpace(ip))
	if parsed == nil {
		return ""
	}
	if parsed.IsLoopback() || parsed.IsPrivate() || parsed.IsLinkLocalUnicast() || parsed.IsUnspecified() {
		return ipLocationPrivate
	}

	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://ipwho.is/"+parsed.String()+"?lang=zh-CN", nil)
	if err != nil {
		return ""
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "Velnora")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return ""
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return ""
	}
	var body struct {
		Success    bool   `json:"success"`
		Country    string `json:"country"`
		Region     string `json:"region"`
		City       string `json:"city"`
		Connection struct {
			ISP string `json:"isp"`
		} `json:"connection"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil || !body.Success {
		return ""
	}
	return formatIPPlace(body.Country, body.Region, body.City, body.Connection.ISP)
}

func formatIPPlace(country, region, city, isp string) string {
	parts := make([]string, 0, 3)
	seen := map[string]struct{}{}
	for _, part := range []string{country, region, city} {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		if _, ok := seen[part]; ok {
			continue
		}
		seen[part] = struct{}{}
		parts = append(parts, part)
	}
	place := strings.Join(parts, " ")
	isp = strings.TrimSpace(isp)
	if isp == "" || strings.Contains(place, isp) {
		return place
	}
	if place == "" {
		return isp
	}
	return place + " · " + isp
}
