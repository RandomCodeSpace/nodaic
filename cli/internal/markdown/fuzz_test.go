package markdown

import (
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"testing"

	"golang.org/x/net/html"
)

// sample has all test pages in one text.
func sample() string {
	files, _ := filepath.Glob("testdata/pages/*.md")
	var b strings.Builder
	for _, file := range files {
		source, _ := os.ReadFile(file)
		b.Write(source)
		b.WriteString("\n\n")
	}
	return b.String()
}

// FuzzRead looks for a panic, an endless loop, and HTML that is not safe.
func FuzzRead(f *testing.F) {
	files, _ := filepath.Glob("testdata/pages/*.md")
	for _, file := range files {
		source, err := os.ReadFile(file)
		if err != nil {
			f.Fatal(err)
		}
		for _, part := range strings.Split(string(source), "\n## ") {
			f.Add([]byte(part))
		}
	}
	readers := []*Reader{}
	for _, set := range []string{"plain", "extra", "material", "blocks"} {
		readers = append(readers, New(Options{Extensions: sets[set]}))
	}
	f.Fuzz(func(t *testing.T, source []byte) {
		if len(source) > 1<<14 {
			return
		}
		include := func(string) (string, error) { return "a\n\n- b", nil }
		for _, r := range readers {
			page := r.Read("page.md", source, Hooks{Include: include})
			checkSafe(t, page.HTML)
		}
	})
}

// ownDrawing is an SVG of this package. A page cannot have one.
var ownDrawing = regexp.MustCompile(regexp.QuoteMeta(chevron) + `|<svg class="nd-progress-bar nd" aria-hidden="true" focusable="false" width="[0-9.]+%" height="100%"></svg>`)

func checkSafe(t *testing.T, text string) {
	root, err := html.Parse(strings.NewReader(ownDrawing.ReplaceAllString(text, "")))
	if err != nil {
		t.Fatal(err)
	}
	for n := range root.Descendants() {
		if n.Type == html.CommentNode {
			t.Errorf("A comment is in %q", text)
		}
		if n.Type != html.ElementNode {
			continue
		}
		if droppedTags[n.Data] || n.Data == "button" || n.Data == "form" {
			t.Errorf("%s is in %q", n.Data, text)
		}
		for _, a := range n.Attr {
			if a.Key == "style" || strings.HasPrefix(a.Key, "on") || addressAttributes[a.Key] && !safeAddress(a.Val, n.Data != "a") {
				t.Errorf("%s=%q is in %q", a.Key, a.Val, text)
			}
		}
	}
}

// BenchmarkSite reads 15,000 pages of 4 kB and keeps the results, as the build of a large site does.
func BenchmarkSite(b *testing.B) {
	files, _ := filepath.Glob("testdata/pages/material-*.md")
	r := New(Options{Extensions: sets["material"]})
	sources := make([][]byte, len(files))
	for i, file := range files {
		source, err := os.ReadFile(file)
		if err != nil {
			b.Fatal(err)
		}
		for len(source) < 4096 {
			source = append(append(source, "\n\n"...), source...)
		}
		sources[i] = source[:4096]
	}
	pages := make([]Page, 15_000)
	b.SetBytes(int64(len(pages) * 4096))
	for b.Loop() {
		clear(pages)
		var next atomic.Int64
		var wait sync.WaitGroup
		for range runtime.GOMAXPROCS(0) {
			wait.Go(func() {
				for i := int(next.Add(1)) - 1; i < len(pages); i = int(next.Add(1)) - 1 {
					pages[i] = r.Read("page.md", sources[i%len(sources)], Hooks{})
				}
			})
		}
		wait.Wait()
	}
}
