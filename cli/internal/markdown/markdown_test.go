package markdown

import (
	"errors"
	"fmt"
	"html"
	"math/rand/v2"
	"reflect"
	"runtime"
	"runtime/debug"
	"strings"
	"sync"
	"testing"
	"time"
)

func readWith(set, source string, hooks Hooks) Page {
	return New(Options{Extensions: extensionsOf(set)}).Read("page.md", []byte(source), hooks)
}

// issueLines gives the lines of the issues.
func issueLines(page Page) (lines []int) {
	for _, issue := range page.Issues {
		lines = append(lines, issue.Line)
	}
	return lines
}

func TestSafety(t *testing.T) {
	for _, test := range []struct {
		name, source string
		absent       string
		lines        []int
	}{
		{"script", "Text\n\n<script>alert(1)</script>\n\nEnd", "alert", []int{3}},
		{"script in text", "Text <script>alert(1)</script> end", "alert", []int{1}},
		{"script without end", "Text\n\n<script>alert(1)\n\nEnd", "<script", []int{3}},
		{"script over blocks", "<div markdown>\n<script>\n\n# alert\n\n*a* alert\n</div>\n\nEnd", "alert", []int{2}},
		{"script over text", "a *b <script>alert* **c</script> d**", "script", []int{1}},
		{"capitals", "<SCRIPT>alert(1)</SCRIPT>", "alert", []int{1}},
		{"style element", "<style>p{color:red}</style>", "color", []int{1}},
		{"style attribute", "<p>\n<b style=\"color:red\">a</b></p>", "style", []int{2}},
		{"event", "<img src=\"a.png\" onerror=\"alert(1)\">", "onerror", []int{1}},
		{"event after a slash", "<img/onerror=alert(1) src=a.png>", "onerror", []int{1}},
		{"event in an attribute list", "[a](b){onclick=\"alert(1)\"}", "onclick", []int{1}},
		{"style in an attribute list", "# a {style=\"color:red\"}", "style", []int{1}},
		{"frame", "<iframe src=\"https://example.com\"></iframe>", "iframe", []int{1}},
		{"drawing", "<svg onload=\"alert(1)\"><script>alert(1)</script></svg>", "alert", []int{1}},
		{"form", "<form action=\"/x\"><button>Go</button></form>", "<form", []int{1, 1}},
		{"meta", "<meta http-equiv=\"refresh\" content=\"0\">", "<meta", []int{1}},
		{"base", "<base href=\"https://example.com\">", "<base", []int{1}},
		{"address", "[a](javascript:alert(1))", "javascript", []int{1}},
		{"address with capitals", "[a](JaVaScRiPt:alert(1))", "cript:", []int{1}},
		{"address with an entity", "[a](javascript&#58;alert(1))", "alert", []int{1}},
		{"address with a tab", "<a href=\"java&#9;script:alert(1)\">a</a>", "alert", []int{1}},
		{"address of a reference", "[a][b]\n\n[b]: javascript:alert(1)", "alert", []int{1}},
		{"address in angles", "<javascript:alert(1)>", "href", []int{1}},
		{"address of a picture", "![a](data:text/html,x)", "data:", []int{1}},
		{"link with data", "[a](data:text/html,x)", "data:", []int{1}},
		{"local program", "[a](vbscript:x)", "vbscript", []int{1}},
		{"comment", "<!-- <script>alert(1)</script> -->", "alert", nil},
		{"quote in an attribute", "[a](b \"x&quot; onclick=&quot;y\")", " onclick=\"", nil},
		{"code", "`<script>`\n\n    <script>\n", "<script>", nil},
		{"language", "```\"><script>\nx\n```", "<script>", []int{1}},
		{"note", "!!! note \"<script>x</script>\"\n    a", "<script>", []int{1}},
		{"end of the frame", "</div></main>\n\ntext</article>", "</", nil},
	} {
		t.Run(test.name, func(t *testing.T) {
			page := readWith("material", test.source, Hooks{})
			html := page.HTML
			if test.name == "end of the frame" {
				html = strings.ReplaceAll(html, "</p>", "")
			}
			if strings.Contains(html, test.absent) {
				t.Errorf("%q is in %s", test.absent, page.HTML)
			}
			if got := issueLines(page); !reflect.DeepEqual(got, test.lines) {
				t.Errorf("Issues: %v, want the lines %v\n%s", page.Issues, test.lines, page.HTML)
			}
		})
	}
}

func TestOpenElementsAreClosed(t *testing.T) {
	html := readWith("material", "<div><section>\n\ntext\n\n> <b>quote\n\nend", Hooks{}).HTML
	for _, name := range []string{"div", "section", "b", "blockquote"} {
		if strings.Count(html, "<"+name+">") != strings.Count(html, "</"+name+">") {
			t.Errorf("%s is not closed: %s", name, html)
		}
	}
}

func TestAlerts(t *testing.T) {
	for _, set := range []string{"plain", "material"} {
		for _, name := range []string{"NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"} {
			html := readWith(set, "> [!"+name+"]\n> The *text*.\n>\n> - a", Hooks{}).HTML
			if !strings.Contains(html, `class="nd-note nd-flow nd"`) || !strings.Contains(html, "<em>text</em>") ||
				!strings.Contains(html, "<li>") || strings.Contains(html, "[!") || strings.Contains(html, "blockquote") {
				t.Errorf("%s %s: %s", set, name, html)
			}
		}
	}
}

func TestHooks(t *testing.T) {
	source := `# The *title*

[One](a.md "t") ![Two](b.png) <a href="c.md">c</a> <img src="d.png">

[Example](live/button)

:material-check: :unknown-icon:

` + "`#!go x := 1` `y`" + `

` + "```go title=\"main.go\" linenums=\"3\" hl_lines=\"1 2\"\na\nb\n```" + `

` + "```mermaid\ngraph LR\n```\n"
	var calls []string
	note := func(format string, values ...any) { calls = append(calls, fmt.Sprintf(format, values...)) }
	page := readWith("material", source, Hooks{
		Link:    func(to string, image bool) (string, error) { note("link %s %t", to, image); return "/l/" + to, nil },
		RawLink: func(to string, image bool) (string, error) { note("raw %s %t", to, image); return "/r/" + to, nil },
		Block: func(to, title string) (string, bool, error) {
			note("block %s %s", to, title)
			return "<live></live>", true, nil
		},
		Icon: func(name string) (string, bool) {
			note("icon %s", name)
			return "<svg></svg>", name == "material-check"
		},
		InlineCode: func(language, text string) (string, error) {
			note("inline %s %s", language, text)
			return "<i>x</i>", nil
		},
		Code:    func(b CodeBlock) (string, error) { note("code %+v", b); return "<pre>code</pre>", nil },
		Diagram: func(text string) (string, error) { note("diagram %q", text); return "<figure></figure>", nil },
	})
	want := []string{"icon material-check", "icon unknown-icon", "link a.md false", "link b.png true", "raw c.md false", "raw d.png true", "block live/button Example",
		"inline go x := 1",
		"code {Language:go Title:main.go Text:a\nb Numbers:3 Marked:[1 2]}", `diagram "graph LR"`}
	if !reflect.DeepEqual(calls, want) {
		t.Errorf("calls:\n%s\nwant:\n%s", strings.Join(calls, "\n"), strings.Join(want, "\n"))
	}
	for _, part := range []string{`href="/l/a.md"`, `src="/l/b.png"`, `href="/r/c.md"`, `src="/r/d.png"`, "<live></live>",
		"<svg></svg>", ":unknown-icon:", "<i>x</i>", "<pre>code</pre>", "<figure></figure>"} {
		if !strings.Contains(page.HTML, part) {
			t.Errorf("%s is not in %s", part, page.HTML)
		}
	}
	if len(page.Issues) > 0 {
		t.Error(page.Issues)
	}

	plain := readWith("material", source, Hooks{})
	if len(plain.Issues) > 0 || !strings.Contains(plain.HTML, `href="a.md"`) || !strings.Contains(plain.HTML, "graph LR") {
		t.Error(plain.Issues, plain.HTML)
	}

	fault := errors.New("fault")
	bad := readWith("material", source, Hooks{
		Link:       func(string, bool) (string, error) { return "", fault },
		Block:      func(string, string) (string, bool, error) { return "", false, fault },
		InlineCode: func(string, string) (string, error) { return "", fault },
		Code:       func(CodeBlock) (string, error) { return "", fault },
		Diagram:    func(string) (string, error) { return "", fault },
	})
	if got := issueLines(bad); !reflect.DeepEqual(got, []int{3, 3, 3, 3, 5, 5, 9, 11, 16}) {
		t.Error(got, bad.Issues)
	}
	if !strings.Contains(bad.HTML, "graph LR") || !strings.Contains(bad.HTML, "x := 1") {
		t.Error("The text of a part with a fault is not in the page.", bad.HTML)
	}

	unsafe := readWith("material", "[a](b)", Hooks{Link: func(string, bool) (string, error) { return "javascript:x", nil }})
	if strings.Contains(unsafe.HTML, "javascript") {
		t.Error(unsafe.HTML)
	}
}

func TestPageData(t *testing.T) {
	for _, test := range []struct {
		name, source, title string
		hasTitle            bool
		headings            []Heading
		meta                map[string]any
		lines               []int
	}{
		{"first heading", "# A *b*\n\n## C\n\n## C", "A b", true, []Heading{{"a-b", "A b", 1}, {"c", "C", 2}, {"c_1", "C", 2}}, map[string]any{}, nil},
		{"front matter", "---\ntitle: T\nhide: [toc]\n---\n## C", "T", false, []Heading{{"c", "C", 2}}, map[string]any{"title": "T", "hide": []any{"toc"}}, nil},
		{"both", "---\ntitle: T\n---\n# C", "T", true, []Heading{{"c", "C", 1}}, map[string]any{"title": "T"}, nil},
		{"plain lines", "Title: T\nAuthor: A\n    B\n\ntext", "T", false, nil, map[string]any{"title": "T", "author": "A B"}, nil},
		{"title later", "text\n\n# C", "C", true, []Heading{{"c", "C", 1}}, map[string]any{}, nil},
		{"raw title", "<h1 align=\"center\">C</h1>\n\ntext", "", true, nil, map[string]any{}, nil},
		{"wrong YAML", "---\na: 1\nb: @x\n---\ntext", "", false, nil, map[string]any{}, []int{3}},
		{"empty", "", "", false, nil, map[string]any{}, nil},
		{"line after the front matter", "---\na: 1\n---\n\n<script></script>", "", false, nil, map[string]any{"a": uint64(1)}, []int{5}},
	} {
		t.Run(test.name, func(t *testing.T) {
			page := readWith("plain", test.source, Hooks{})
			if page.Title != test.title || page.HasTitle != test.hasTitle || !reflect.DeepEqual(page.Headings, test.headings) ||
				!reflect.DeepEqual(page.Meta, test.meta) || !reflect.DeepEqual(issueLines(page), test.lines) {
				t.Errorf("%+v", page)
			}
		})
	}
}

func TestPageIDs(t *testing.T) {
	page := readWith("material", "# A\n\n[b](x){ #b }\n\n<a id=\"c\"></a><a name=\"n\"></a>\n\n- d\n{ #d }\n\n## E { #e }", Hooks{})
	if want := []string{"a", "b", "c", "n", "d", "e"}; !reflect.DeepEqual(page.IDs, want) {
		t.Errorf("%q, want %q\n%s", page.IDs, want, page.HTML)
	}
}

func TestTemplateAddress(t *testing.T) {
	calls := 0
	page := readWith("material", "text\n\n[a]({{ url }}) <a href=\"{{b.url}}\"><img src=\"{{ c }}\"></a>", Hooks{
		Link: func(string, bool) (string, error) { calls++; return "", errors.New("wrong") }})
	if len(page.Issues) != 1 || page.Issues[0].Line != 3 || calls > 0 {
		t.Error(page.Issues, calls)
	}
}

func TestSnippets(t *testing.T) {
	files := map[string]string{"twice": "--8<-- \"twice2\"\n--8<-- \"twice2\"", "self": "a\n--8<-- \"self\"\nb"}
	for i := 2; i < 60; i++ {
		files[fmt.Sprintf("twice%d", i)] = fmt.Sprintf("--8<-- \"twice%d\"\n--8<-- \"twice%d\"", i+1, i+1)
	}
	files["twice60"] = ""
	hooks := Hooks{Include: func(path string) (string, error) {
		if text, ok := files[path]; ok {
			return text, nil
		}
		return "", errors.New("it does not exist")
	}}
	// The key is the text of a page, and the value has the lines of its issues.
	for source, want := range map[string][]int{
		"a\n\n--8<-- \"none\"":                 {3},
		"--8<-- \"https://example.com/a\"":     {1},
		"--8<-- \"self:part\"":                 {1},
		"--8<-- \"self\"\n\n<script></script>": {3},
		"--8<-- \"twice\"":                     {1},
	} {
		if page := readWith("material", source, hooks); !reflect.DeepEqual(issueLines(page), want) {
			t.Errorf("%q: %v", source, page.Issues)
		}
	}
}

func TestOptions(t *testing.T) {
	r := New(Options{Extensions: map[string]map[string]any{"wikilinks": nil, "extra": nil, "admonition": {}, "github-callouts": nil}})
	if got := r.Unknown(); !reflect.DeepEqual(got, []string{"wikilinks"}) {
		t.Error(got)
	}
	// Without its extension, a mark is text.
	html := readWith("plain", "!!! note\n    a\n\n==b== ++c++ ~~d~~ :smile: $e$ [^1]", Hooks{}).HTML
	for _, part := range []string{"!!! note", "==b==", "++c++", "~~d~~", ":smile:", "$e$", "[^1]"} {
		if !strings.Contains(html, part) {
			t.Errorf("%s is not in %s", part, html)
		}
	}
}

func TestAnnotations(t *testing.T) {
	source := "```yaml\na: 1  # (1)!\n# (2)!\nb: \"é & (1)\" # see (2) and (9)\nc: d  # (7)!\n```\n\n1.  One\n2.  Two\n\n    More\n"
	// The hook writes tags and entities, as a highlighter does.
	var text string
	hooks := Hooks{Code: func(b CodeBlock) (string, error) {
		text = b.Text
		return `<div title="a"><button>Copy</button><pre><code><span data-line="1">` +
			strings.ReplaceAll(html.EscapeString(b.Text), "\n", "</span>\n<span data-line=\"1\">") + "</span></code></pre></div>", nil
	}}
	extensions := extensionsOf("material")
	page := New(Options{Extensions: extensions, Annotate: true}).Read("page.md", []byte(source), hooks)
	if want := "a: 1\n\nb: \"é & (1)\" # see  and (9)\nc: d  # (7)!"; text != want {
		t.Errorf("%q, want %q", text, want)
	}
	for _, part := range []string{
		`a: 1</span><a class="docs-annotation" href="#docs:code1-1" id="docs:code1-mark1" aria-label="Note 1" data-number="1"></a>`,
		`<span data-line="1"></span><a class="docs-annotation" href="#docs:code1-2" id="docs:code1-mark2" aria-label="Note 2" data-number="2"></a>`,
		`# see <a class="docs-annotation" href="#docs:code1-2" aria-label="Note 2" data-number="2"></a> and (9)`,
		`<li id="docs:code1-1">One<a href="#docs:code1-mark1" aria-label="Back to the code">↩</a></li>`,
		`<li id="docs:code1-2">`,
	} {
		if !strings.Contains(page.HTML, part) {
			t.Errorf("%s\nis not in\n%s", part, page.HTML)
		}
	}
	for name, page := range map[string]Page{
		"no feature": readWith("material", source, hooks),
		"no list":    New(Options{Extensions: extensions, Annotate: true}).Read("", []byte("```\na # (1)!\n```\n\ntext"), hooks),
		"other text": New(Options{Extensions: extensions, Annotate: true}).Read("", []byte(source), Hooks{
			Code: func(CodeBlock) (string, error) { return "<pre>x</pre>", nil }}),
	} {
		if strings.Contains(page.HTML, "docs:code") {
			t.Errorf("%s: %s", name, page.HTML)
		}
	}
	class := readWith("material", "``` {.py .annotate}\na # (1)!\n```\n\n1. One", Hooks{})
	if !strings.Contains(class.HTML, `a<a class="docs-annotation"`) {
		t.Error(class.HTML)
	}
	for _, line := range []string{"x // (1)!", "x /* (1)! */", "x <!-- (1)! -->", "x -- (1)!", "x ; (1)!", "x {# (1)! #}", "x # (1)! more"} {
		if text, places := annotations(line, 1); len(places) != 1 || !strings.HasPrefix(text, "x") || strings.Contains(text, "(") {
			t.Errorf("%q: %q %v", line, text, places)
		}
	}
	for _, line := range []string{"f(1)", "a#(1)", "'#fff' (1)"} {
		if text, places := annotations(line, 1); text != line || places != nil {
			t.Errorf("%q: %q %v", line, text, places)
		}
	}
}

func TestSchemesAndTables(t *testing.T) {
	page := readWith("material", "![a](a.png#only-light) <img src=\"b.png#only-dark\"> ![c](c.png#x)\n\n"+
		"<table><tr><th>A</th></tr></table>\n\n<table><tr><td>B</td></tr></table>\n\n"+
		"<table><caption>C</caption><thead></thead></table>\n\n<table markdown><tr><th>D</th></tr></table>", Hooks{})
	for _, part := range []string{
		`src="a.png#only-light" alt="a" data-scheme="light"`, `src="b.png#only-dark" data-scheme="dark"`, `src="c.png#x" alt="c" loading`,
		`<div class="nd-table nd"><table><caption class="nd-hidden nd">Data</caption><tr><th>A</th></tr></table></div>`,
		"\n<table><tr><td>B</td></tr></table>\n",
		`<div class="nd-table nd"><table><caption>C</caption><thead></thead></table></div>`,
	} {
		if !strings.Contains(page.HTML, part) {
			t.Errorf("%s\nis not in\n%s", part, page.HTML)
		}
	}
	if strings.Count(page.HTML, "<div") != strings.Count(page.HTML, "</div>") {
		t.Error(page.HTML)
	}
}

func TestBlockFaults(t *testing.T) {
	for source, want := range map[string]string{
		"/// note\ntext":                                                       "Write the end of the block note: a line with the same number of `/`.",
		"/// tab\ntext\n///":                                                   "Correct the block tab: write a text after `|`.",
		"/// note\n    open: true\n\ntext\n///":                                "Correct the block note: it has no option `open`.",
		"/// details\n    open: 1\n\ntext\n///":                                "Correct the block details: write `open` as true or false.",
		"/// details\n    code\n\ntext\n///":                                   "Correct the block details: write the options as `name: value`, or put an empty line before the content.",
		"/// html | script\nalert(1)\n///":                                     "The element script is not possible in a page. It is removed.",
		"/// html | b[onclick=\"alert(1)\"]\na\n///":                           "The attribute onclick of b is not possible in a page. It is removed.",
		"/// html | a[href=\"javascript:alert(1)\"]\na\n///":                   "This address is removed: use an HTTP, HTTPS, email or local address.",
		"/// html | div\n    markdown: html\n\n<script>alert(1)</script>\n///": "The element script is not possible in a page. It is removed.",
	} {
		page := readWith("blocks", source, Hooks{})
		if len(page.Issues) != 1 || page.Issues[0].Message != want {
			t.Errorf("%q: %v, want %s", source, page.Issues, want)
		}
		checkSafe(t, page.HTML)
		if strings.Contains(page.HTML, "alert") {
			t.Error(page.HTML)
		}
	}
}

func TestIDs(t *testing.T) {
	kwds := func(name string) map[string]any { return map[string]any{"kwds": map[string]any{"case": name}} }
	for _, test := range []struct {
		slugify any
		want    string
	}{
		{nil, "uber-mae-0_1"},
		{"markdown.extensions.toc.slugify", "uber-mae-0_1"},
		{"python", "über-maße-0_1"},
		{"pymdownx.slugs.uslugify_cased", "Über-Maße-0_1"},
		{kwds("lower"), "über-maße-0_1"},
		{kwds("none"), "Über-Maße-0_1"},
	} {
		r := New(Options{Extensions: map[string]map[string]any{"toc": {"slugify": test.slugify, "toc_depth": uint64(1)}}})
		page := r.Read("page.md", []byte("[TOC]\n\n# Über Maße 0_1\n\n## B"), Hooks{})
		if got := page.Headings[0].ID; got != test.want {
			t.Errorf("%v: %s, want %s", test.slugify, got, test.want)
		}
		if strings.Contains(page.HTML, `href="#b"`) {
			t.Error("toc_depth has no effect.")
		}
	}
}

func TestLimits(t *testing.T) {
	bomb := "---\na0: &a0 [x, x]\n"
	for i := range 40 {
		bomb += fmt.Sprintf("a%d: &a%d [*a%d, *a%d]\n", i+1, i+1, i, i)
	}
	readWith("material", bomb+"---\ntext", Hooks{})
	for name, source := range map[string]string{
		"file":  strings.Repeat("a\n", maxFile/2+1),
		"line":  strings.Repeat("a", maxLine+1),
		"depth": strings.Repeat("> ", 500) + "a",
		"table": "|a|b|\n|-|-|\n" + strings.Repeat("|a|b|\n", maxCells/2+1),
	} {
		if page := readWith("material", source, Hooks{}); len(page.Issues) == 0 {
			t.Errorf("%s has no issue.", name)
		}
	}
}

// units are the marks of Markdown.
var units = []string{"/// note\n", "/// note\na\n///\n", "/// tab | a\n///\n", "/// figure-caption\na\n///\n", "- a\n\n    /// note\n\n",
	"/// define\na\n\n- b\n///\n", "`'", "'", "--", "[=", "[=5% ", "NOTE: a\n", "> NOTE: a\n", "<table><th>", "<table>",
	"```\na # (1)!\n```\n\n1. a\n\n", "# (1) ", "////", "[", "![", "[a](", "[a][", "(", "*", "**a ", "*a _b ", "_a", "`", "`` ` ", "<", "<a ", "<b>", "</b>", "<div>\n",
	"<div>\n\n", "<!--", "<!-- ", "&", "$", "$a ", "\\(", ":a", ":a: ", "~", "~a", "^a", "==a", "++a", "{++", "{~~", "{==a", "{", "a{", "a {: ",
	"> ", ">\n", "- ", "- a\n", "1. a\n\n", "    ", "\t", "#", "# a\n", "# a\n\n", "|", "|a\n", "a|b\n-|-\n", "```\n", "````\n```\n",
	"[^a]", "[^a]: b\n", "[^a]: b\n\n", "[a]: b\n", "*[a]: b\n", "a\n: b\n", "!!! a\n    ", "=== \"a\"\n", "=== \"a\"\n\n    b\n\n",
	"??? a\n\n", "- [ ] a\n", "https://a.b ", "www.", "a@b.c ", "a@", "@", ".", "\\", "\"", "a\n", "\n", "a  \n", "$$\n", "$$ ",
	"\\begin{a}\n", "\u00a0", "[TOC]\n\n", "{a}\n", "a\n===\n", "---\n", "--8<--\n", "<script>", "<p>\n\n</p>", "<svg ", "<a b=\"", "a<b", "(c) ", "1/2 "}

// TestMixedMarks reads marks in a random order. It finds a panic faster than FuzzRead, because the text is Markdown.
func TestMixedMarks(t *testing.T) {
	r := New(Options{Extensions: all, Annotate: true})
	more := []string{"\n", "\n\n", "    ", " ", "a", "é", "]", ")", "}", ">", "**", "==", "~~", "</div>", "<div markdown>", "<td>", "{: #a .b}",
		"[a](b)", "![a](b)", "`a`", "--8<-- \"a\"\n", "/// note\n", "\n/// note | a\n", "\n///\n", "\n//// tab | a\n", "\n////\n", "    open: true\n", "/// define\n",
		"/// html | ", "/// figure-caption | ", "\n    /// details\n", "    ///\n", "[=5%]", "NOTE: ", ">? TIP: ", "# (1)!", "\n1. a", "<table>", "<th>", "'", "$$", "\x00", "\xff", "\x02", "\x03"}
	marks := append(more, units...)
	random := rand.New(rand.NewPCG(1, 2))
	for range 20_000 {
		var b strings.Builder
		for range 1 + random.IntN(30) {
			b.WriteString(marks[random.IntN(len(marks))])
		}
		source := b.String()
		if random.IntN(20) == 0 {
			source = "---\n" + strings.ReplaceAll(source, "{", ": ") + "\n---\n" + source
		}
		func() {
			defer func() {
				if fault := recover(); fault != nil {
					t.Fatalf("%q: %v\n%s", source, fault, debug.Stack())
				}
			}()
			include := func(string) (string, error) { return "b\n\n- c", nil }
			checkSafe(t, r.Read("page.md", []byte(source), Hooks{Include: include}).HTML)
		}()
	}
}

// TestTime reads texts that are bad for a parser. The time must not grow with the square of the length.
func TestTime(t *testing.T) {
	r := New(Options{Extensions: all, Annotate: true})
	var wait sync.WaitGroup
	limit := make(chan bool, max(runtime.GOMAXPROCS(0)*3/4, 1))
	for _, unit := range units {
		wait.Go(func() {
			limit <- true
			defer func() { <-limit }()
			source := []byte(strings.Repeat(unit, 200_000/len(unit)))
			start := time.Now()
			r.Read("page.md", source, Hooks{})
			if spent := time.Since(start); spent > 10*time.Second {
				t.Errorf("%q needs %v.", unit, spent)
			} else if testing.Verbose() && spent > 200*time.Millisecond {
				t.Logf("%q needs %v.", unit, spent)
			}
		})
	}
	wait.Wait()
}

func TestManyGoroutines(t *testing.T) {
	r := New(Options{Extensions: sets["material"]})
	source := []byte(sample())
	want := r.Read("page.md", source, Hooks{})
	var wait sync.WaitGroup
	for range 32 {
		wait.Go(func() {
			if got := r.Read("page.md", source, Hooks{}); !reflect.DeepEqual(got, want) {
				t.Error("The result is different.")
			}
		})
	}
	wait.Wait()
}

func TestWrongFence(t *testing.T) {
	r := New(Options{Extensions: map[string]map[string]any{"pymdownx.superfences": {}}})
	page := r.Read("a.md", []byte("---\ntitle: A\n---\n\n- one\n\n    ``` yaml title=\"a\" .annotate\n    a: 1\n    ```\n"), Hooks{})
	if len(page.Issues) != 1 || page.Issues[0].Line != 7 || !strings.Contains(page.Issues[0].Message, "does not start a code block") {
		t.Errorf("%+v", page.Issues)
	}
	for _, text := range []string{"``` yaml\na: 1\n```\n", "```a ` b```\n", "````md\n``` x .y\na\n```\n````\n", "~~~ x .y\n"} {
		if page := r.Read("a.md", []byte(text), Hooks{}); len(page.Issues) > 0 {
			t.Errorf("%q: %+v", text, page.Issues)
		}
	}
}
