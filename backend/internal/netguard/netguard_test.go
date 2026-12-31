package netguard

import (
	"net/http"
	"net/http/httptest"
	"net/netip"
	"net/url"
	"testing"
)

func TestIsPublic(t *testing.T) {
	for ip, want := range map[string]bool{
		"8.8.8.8": true, "2606:4700::1111": true,
		"127.0.0.1": false, "10.0.0.1": false, "172.17.0.1": false,
		"192.168.1.1": false, "169.254.169.254": false, "100.64.0.1": false,
		"0.0.0.0": false, "::1": false, "fd00::1": false, "fe80::1": false,
		"::ffff:127.0.0.1": false, "64:ff9b::7f00:1": false,
	} {
		if got := IsPublic(netip.MustParseAddr(ip)); got != want {
			t.Errorf("IsPublic(%s) = %v, want %v", ip, got, want)
		}
	}
}

func TestValidateURL(t *testing.T) {
	for raw, ok := range map[string]bool{
		"https://example.com/a": true,
		"file:///etc/passwd":    false,
		"chrome://version":      false,
		"javascript:alert(1)":   false,
		"example.com":           false,
		"http://127.0.0.1:3002": false,
		"http://[::1]/":         false,
	} {
		if err := ValidateURL(raw); (err == nil) != ok {
			t.Errorf("ValidateURL(%q) = %v, want ok=%v", raw, err, ok)
		}
	}
}

// Names that resolve to loopback must be stopped at dial time.
func TestProxyBlocksPrivateDestinations(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
	defer target.Close()
	proxy := httptest.NewServer(Handler())
	defer proxy.Close()

	pu, _ := url.Parse(proxy.URL)
	tu, _ := url.Parse(target.URL)
	c := &http.Client{Transport: &http.Transport{Proxy: http.ProxyURL(pu)}}

	get := func() int {
		req, _ := http.NewRequest("GET", "http://localhost:"+tu.Port()+"/", nil)
		// http.ProxyURL is applied unconditionally, unlike ProxyFromEnvironment.
		resp, err := c.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		return resp.StatusCode
	}
	if got := get(); got != http.StatusForbidden {
		t.Errorf("private target: got %d, want 403", got)
	}
	t.Setenv("ALLOW_PRIVATE_TARGETS", "true")
	if got := get(); got != http.StatusOK {
		t.Errorf("with override: got %d, want 200", got)
	}
}
