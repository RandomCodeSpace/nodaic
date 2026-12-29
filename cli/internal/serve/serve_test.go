package serve

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestServer(t *testing.T) {
	base := t.TempDir()
	root := filepath.Join(base, "site")
	for name, text := range map[string]string{
		"private.txt": "secret", "site/index.html": "<html lang>home", "site/404.html": "own page", "site/a b/index.html": "<html lang>space",
		"site/guide/index.html": "<html lang>guide", "site/.hidden": "secret", "site/.git/config": "secret", "site/style.css": "a{}", "site/empty/x.txt": "x",
	} {
		file := filepath.Join(base, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(file), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.Symlink("../private.txt", filepath.Join(root, "link.txt")); err != nil && runtime.GOOS != "windows" {
		t.Fatal(err)
	}
	for _, test := range []struct {
		method, host, address string
		dev                   bool
		status                int
		want                  string
	}{
		{"GET", "localhost:1", "/docs/", false, 200, "<html lang>home"},
		{"GET", "127.0.0.1:1", "/docs/guide/", false, 200, "<html lang>guide"},
		{"GET", "localhost:1", "/docs/guide/", true, 200, "<html data-dev lang>guide"},
		{"GET", "localhost:1", "/docs/style.css", true, 200, "a{}"},
		{"HEAD", "localhost:1", "/docs/style.css", false, 200, ""},
		{"GET", "localhost:1", "/", false, 302, "/docs/"},
		{"GET", "localhost:1", "/docs/guide", false, 302, "/docs/guide/"},
		{"GET", "localhost:1", "/docs/a%20b", false, 302, "/docs/a%20b/"},
		{"GET", "localhost:1", "/docs/a%20b/", false, 200, "space"},
		{"GET", "localhost:1", "/docs/wrong/", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/empty/", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/_reload", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/.hidden", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/link.txt", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/../private.txt", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/%2e%2e/private.txt", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/..%5cprivate.txt", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/guide/..%5c..%5cprivate.txt", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/C:%5cprivate.txt", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/guide%5c..%5c..%5cprivate.txt", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/guide%5c..%5c.hidden", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/guide%5cindex.html", false, 404, "own page"},
		{"GET", "localhost:1", "/docs/.git/config", false, 404, "own page"},
		{"POST", "localhost:1", "/docs/", false, 405, "Only GET."},
		{"GET", "example.org:1", "/docs/", false, 403, "Use localhost."},
		{"GET", "localhost", "/docs/", false, 403, "Use localhost."},
	} {
		s := &server{root: root, base: "/docs/", policy: "default-src 'none'", dev: test.dev, waiting: map[chan struct{}]bool{}}
		request := httptest.NewRequest(test.method, test.address, nil)
		request.Host = test.host
		answer := httptest.NewRecorder()
		s.ServeHTTP(answer, request)
		text := answer.Body.String() + answer.Header().Get("Location")
		if answer.Code != test.status || !strings.Contains(text, test.want) || strings.Contains(text, "secret") {
			t.Errorf("%s %s %s: %d %q", test.method, test.host, test.address, answer.Code, text)
		}
		if answer.Header().Get("Content-Security-Policy") == "" || answer.Header().Get("X-Content-Type-Options") != "nosniff" {
			t.Errorf("%s: a header is missing", test.address)
		}
	}
}
