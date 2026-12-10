package httpapi

import (
	"context"
	"testing"
)

func TestLookupIPLocationPrivate(t *testing.T) {
	if got := lookupIPLocation(context.Background(), "127.0.0.1"); got != ipLocationPrivate {
		t.Fatalf("loopback: %q", got)
	}
	if got := lookupIPLocation(context.Background(), "192.168.1.8"); got != ipLocationPrivate {
		t.Fatalf("lan: %q", got)
	}
	if got := lookupIPLocation(context.Background(), "not-an-ip"); got != "" {
		t.Fatalf("invalid: %q", got)
	}
}

func TestFormatIPPlace(t *testing.T) {
	got := formatIPPlace("美国", "加利福尼亚州", "聖荷西", "Google LLC")
	if got != "美国 加利福尼亚州 聖荷西 · Google LLC" {
		t.Fatalf("place: %q", got)
	}
	if got := formatIPPlace("中国", "浙江", "浙江", ""); got != "中国 浙江" {
		t.Fatalf("dedupe: %q", got)
	}
	if got := formatIPPlace("", "", "", "中国电信"); got != "中国电信" {
		t.Fatalf("isp only: %q", got)
	}
}
