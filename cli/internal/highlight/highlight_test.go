package highlight

import (
	"html"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"testing"

	"github.com/RandomCodeSpace/nodaic/cli/internal/input"
	"github.com/RandomCodeSpace/nodaic/cli/internal/markdown"
	"github.com/alecthomas/chroma/v2/lexers"
)

var markup = regexp.MustCompile(`</?(?:span|mark)\b[^>]*>`)

func copied(code string) string { return html.UnescapeString(markup.ReplaceAllString(code, "")) }

func TestLanguages(t *testing.T) {
	for _, lang := range lexers.Names(true) {
		if languages[strings.ToLower(lang)] == nil {
			t.Errorf("missing %s", lang)
		}
	}
	for _, item := range []struct {
		language, source string
		classes          []string
	}{
		{"tsx", `export const title = <Card text="One" />`, []string{"keyword", "constant", "function", "string"}},
		{"jsonc", "{\n// comment\n\"count\": 2\n}", []string{"comment", "constant"}},
		{"toml", "size = 3\nname = 'one'", []string{"constant", "string"}},
		{"shell-session", "$ echo 'ok'\nok", []string{"parameter", "string"}},
		{"diff", "-removed\n+new", []string{"constant", "string"}},
		{"http", "Content-Type: text/plain", []string{"string", "keyword"}},
		{"TS", "const x = 1; // <script>", []string{"constant", "comment"}},
	} {
		out, known := HTML(item.language, item.source)
		if !known || copied(out) != item.source || strings.Contains(out, "<script>") {
			t.Errorf("%s: %q", item.language, out)
		}
		for _, class := range item.classes {
			if !strings.Contains(out, `class="shiki-token-`+class+`"`) {
				t.Errorf("%s missing %s in %s", item.language, class, out)
			}
		}
	}
}

func TestBlock(t *testing.T) {
	input := "/* first\nsecond */\n\nconst n = '<img>';\n"
	out, err := Block(markdown.CodeBlock{Language: "ts", Text: input, Title: "<script>", Numbers: 42, Marked: []int{2, 4}})
	if err != nil {
		t.Fatal(err)
	}
	_, code, _ := strings.Cut(out, "<code>")
	code, _, _ = strings.Cut(code, "</code>")
	if strings.Contains(out, "style=") || strings.Contains(out, "<script>") || strings.Contains(out, "<img>") || copied(code) != input {
		t.Fatal(out)
	}
	if strings.Count(code, "data-line=") != 4 || strings.Count(code, "<mark>") != 2 ||
		!strings.Contains(code, `<mark><span data-line="43"><span class="shiki-token-comment">second */</span></span>
</mark>`) {
		t.Fatal(out)
	}
}

func TestLimits(t *testing.T) {
	for _, source := range []string{strings.Repeat("<", maxLine+1), strings.Repeat("x\n", maxBlock/2+1), strings.Repeat("/*", 1<<19)} {
		if out, known := HTML("tsx", source); !known || out != html.EscapeString(source) {
			t.Errorf("expected plain text for %d bytes", len(source))
		}
	}
	for _, source := range []string{strings.Repeat("x", maxLine-2) + "=1", strings.Repeat("// text\n", maxBlock/8)} {
		if out, known := HTML("ts", source); !known || !strings.Contains(out, "shiki-token") || copied(out) != source {
			t.Errorf("lost highlighting at %d bytes", len(source))
		}
	}
	input := "<script>alert('&')</script>"
	if out, known := HTML("unknown-language", input); known || out != html.EscapeString(input) {
		t.Error(out)
	}
}

func blocks(tb testing.TB, examples bool) []snippet {
	var blocks []snippet
	fence := regexp.MustCompile("(?ms)^```(\\w+)\\n(.*?)\\n```")
	err := filepath.WalkDir("../../../site", func(path string, e os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if filepath.Base(filepath.Dir(path)) == "site" && e.Name() != "docs" && (!examples || e.Name() != "examples") {
			if e.IsDir() {
				return filepath.SkipDir
			}
			return nil
		}
		if e.IsDir() {
			return nil
		}
		if !strings.HasSuffix(path, ".md") && !strings.HasSuffix(path, ".tsx") {
			return nil
		}
		b, err := input.Read(path)
		if err != nil {
			return err
		}
		if strings.HasSuffix(path, ".tsx") {
			blocks = append(blocks, snippet{"tsx", string(b)})
			return nil
		}
		for _, pair := range fence.FindAllStringSubmatch(string(b), -1) {
			if pair[1] != "mermaid" {
				blocks = append(blocks, snippet{pair[1], pair[2]})
			}
		}
		return nil
	})
	if err != nil || len(blocks) == 0 {
		tb.Fatalf("read site blocks: %v", err)
	}
	return blocks
}

func TestSite(t *testing.T) {
	examples := blocks(t, true)
	t.Logf("%d examples and code blocks", len(examples))
	for i, p := range examples {
		out, known := HTML(p.language, p.text)
		// A command such as `npm install` has no word with a color.
		plain := p.language != "sh" && !strings.Contains(out, "shiki-token-")
		if !known || copied(out) != p.text || strings.Contains(out, "<span style=") || plain {
			t.Errorf("block %d (%s): %.80s", i, p.language, out)
		}
	}
}

func BenchmarkBlocks(b *testing.B) {
	for _, test := range []struct {
		name               string
		examples, distinct bool
	}{
		{"site", true, false},
		{"distinct-fences", false, true},
		{"distinct-with-examples", true, true},
	} {
		b.Run(test.name, func(b *testing.B) {
			samples := blocks(b, test.examples)
			workers := runtime.GOMAXPROCS(0)
			for b.Loop() {
				// Start each build with an empty cache.
				clear(cache.items)
				cache.size = 0
				var wg sync.WaitGroup
				for i := range workers {
					wg.Go(func() {
						for j := i; j < 15000; j += workers {
							p := samples[j%len(samples)]
							if test.distinct {
								p.text += "\n" + strconv.Itoa(j)
							}
							HTML(p.language, p.text)
						}
					})
				}
				wg.Wait()
			}
		})
	}
}
