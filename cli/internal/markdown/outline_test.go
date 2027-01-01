package markdown

import (
	"bytes"
	"fmt"
	"maps"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"

	"github.com/goccy/go-yaml"
	"golang.org/x/net/html"
	"golang.org/x/net/html/atom"
)

// outliner writes the structure of our HTML as testdata/expect.py does for the HTML of the real programs.
type outliner struct {
	lines []string
	text  string
}

func (o *outliner) flush(depth int) {
	if text := squash(o.text); text != "" {
		o.lines = append(o.lines, strings.Repeat("  ", depth)+"'"+text+"'")
	}
	o.text = ""
}

var spaces = regexp.MustCompile(`[ \t\r\n\f]+`)

func squash(text string) string {
	return strings.Trim(spaces.ReplaceAllString(strings.ReplaceAll(text, "\ufe0f", ""), " "), " ")
}

func (o *outliner) add(depth int, words ...string) {
	o.flush(depth)
	words = slices.DeleteFunc(words, func(word string) bool { return word == "" })
	o.lines = append(o.lines, strings.Repeat("  ", depth)+strings.Join(words, " "))
}

func (o *outliner) children(n *html.Node, depth int, skip ...*html.Node) {
	for c := n.FirstChild; c != nil; c = c.NextSibling {
		if c.Type == html.TextNode {
			o.text += c.Data
		} else if c.Type == html.ElementNode && !slices.Contains(skip, c) {
			o.node(c, depth)
		}
	}
	o.flush(depth)
}

func attr(n *html.Node, name string) (string, bool) {
	for _, a := range n.Attr {
		if a.Key == name {
			return a.Val, true
		}
	}
	return "", false
}

func value(n *html.Node, name string) string { v, _ := attr(n, name); return v }

func when(on bool, text string) string {
	if on {
		return text
	}
	return ""
}

func shown(n *html.Node, hidden ...string) []string {
	var words []string
	for _, name := range []string{"align", "alt", "height", "href", "id", "src", "target", "title", "width"} {
		if v, ok := attr(n, name); ok && !slices.Contains(hidden, name) {
			words = append(words, fmt.Sprintf(`%s="%s"`, name, spaces.ReplaceAllString(strings.ReplaceAll(v, "%20", " "), " ")))
		}
	}
	classes := strings.Fields(value(n, "class"))
	slices.Sort(classes)
	for _, class := range classes {
		// Each element of Nodaic has the class `nd`.
		if class != "nd" && !slices.Contains(hidden, class) {
			words = append(words, "."+class)
		}
	}
	return words
}

// inside gives all elements with a name, in the order of the text.
func inside(n *html.Node, name string) (found []*html.Node) {
	for c := range n.Descendants() {
		if c.Type == html.ElementNode && c.Data == name {
			found = append(found, c)
		}
	}
	return found
}

func hasElement(n *html.Node) bool {
	for c := range n.ChildNodes() {
		if c.Type == html.ElementNode {
			return true
		}
	}
	return false
}

func allText(n *html.Node) string {
	var b strings.Builder
	for c := range n.Descendants() {
		if c.Type == html.TextNode {
			b.WriteString(c.Data)
		}
	}
	return b.String()
}

func (o *outliner) node(n *html.Node, depth int) {
	classes := strings.Fields(value(n, "class"))
	has := func(class string) bool { return slices.Contains(classes, class) }
	id := value(n, "id")
	switch {
	case n.Data == "em" && n.FirstChild != nil && n.FirstChild == n.LastChild && n.FirstChild.Data == "strong" &&
		len(n.Attr)+len(n.FirstChild.Attr) == 0:
		o.add(depth, "strong")
		o.add(depth+1, "em")
		o.children(n.FirstChild, depth+2)
	case has("nd-note"):
		o.add(depth, "note", value(n, "data-tone"), value(n, "data-side"))
		title := n.FirstChild
		if title != nil && strings.HasPrefix(value(title, "class"), "nd-note-title") {
			o.add(depth+1, "title")
			o.children(title, depth+2)
		} else {
			title = nil
		}
		o.children(n, depth+1, title)
	case n.Data == "details":
		_, open := attr(n, "open")
		o.add(depth, "disclosure", when(open, "open"))
		body := n
		var summary *html.Node
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			if c.Data == "summary" && summary == nil {
				summary = c
				o.add(depth+1, "title")
				// The name is in a span, after the icon.
				if last := c.LastChild; last != nil && last.Data == "span" && value(c.FirstChild, "data-icon") != "" {
					c = last
				}
				o.children(c, depth+2)
				c = summary
			}
			if strings.HasPrefix(value(c, "class"), "nd-disclosure-body") {
				body = c
			}
		}
		o.children(body, depth+1, summary)
	case has("nd-tabs"):
		o.add(depth, "tabs")
		selected := false
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			switch c.Data {
			case "input":
				_, selected = attr(c, "checked")
			case "label":
				o.add(depth+1, "tab", when(selected, "selected"))
				o.add(depth+2, "title")
				o.children(c, depth+3)
			case "div":
				o.children(c, depth+2)
			}
		}
	case has("docs-progress"):
		o.add(depth, "progress", value(n.LastChild, "aria-valuenow"))
		o.children(n, depth+1)
	case has("nd-progress"):
	case has("docs-caption"):
		o.add(depth, "number", allText(n))
	case has("test-code"):
		o.add(depth, "code", value(n, "data-info"))
		for _, line := range strings.Split(allText(n), "\n") {
			o.lines = append(o.lines, strings.Repeat("  ", depth+1)+"| "+strings.TrimRight(line, " "))
		}
	case has("arithmatex"):
		o.add(depth, "math", squash(allText(n)))
	case has("nd-table"):
		o.children(n, depth, inside(n, "caption")...)
	case n.Data == "caption" && has("nd-hidden"):
	case n.Data == "table":
		o.add(depth, "table")
		for _, row := range inside(n, "tr") {
			o.add(depth+1, "row")
			for c := row.FirstChild; c != nil; c = c.NextSibling {
				if c.Type == html.ElementNode {
					_, numeric := attr(c, "data-numeric")
					o.add(depth+2, append([]string{"cell", when(numeric, "numeric")}, shown(c)...)...)
					o.children(c, depth+3)
				}
			}
		}
	case n.Data == "ul", n.Data == "ol":
		start := value(n, "start")
		o.add(depth, append([]string{"list", when(n.Data == "ol", "ordered"), when(start != "" && start != "1", "start="+start)}, shown(n)...)...)
		o.children(n, depth+1)
	case n.Data == "li":
		state := ""
		if c := n.FirstChild; c != nil && c.Data == "input" || c != nil && c.FirstChild != nil && c.FirstChild.Data == "input" {
			if c.Data != "input" {
				c = c.FirstChild
			}
			state = "todo"
			if _, done := attr(c, "checked"); done {
				state = "done"
			}
		}
		o.add(depth, append([]string{"item", state}, shown(n)...)...)
		o.children(n, depth+1)
	case n.Data == "input":
	case n.Data == "aside" && strings.HasPrefix(id, "fn:"):
		number, _, _ := strings.Cut(n.FirstChild.Data, ".")
		o.add(depth, "footnote", number)
		n.FirstChild.Data = strings.TrimPrefix(n.FirstChild.Data, number+". ")
		o.children(n, depth+1)
	case n.Data == "a" && value(n, "aria-label") == "Back to the text":
	case n.Data == "sup" && n.FirstChild != nil && strings.HasPrefix(value(n.FirstChild, "id"), "fnref"):
		o.add(depth, "reference", allText(n))
	case has("docs-contents"):
		o.add(depth, "contents")
		o.children(n, depth+1)
	case has("docs-keys"):
		o.add(depth, "keys")
		for _, key := range inside(n, "kbd") {
			o.add(depth+1, "kbd")
			o.children(key, depth+2)
		}
	case has("docs-icon"):
		if len(inside(n, "svg")) == 0 {
			o.text += allText(n)
			return
		}
		o.add(depth, append([]string{"icon"}, shown(n, "docs-icon")...)...)
	case has("docs-comment"):
		o.add(depth, "comment")
		o.children(n, depth+1)
	case has("docs-permalink"):
		o.add(depth, "permalink", value(n, "href"))
	case has("nd-description-list"):
		o.add(depth, "dl")
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			o.children(c, depth+1)
		}
	case n.Data == "svg":
	case n.Data == "p" && len(n.Attr) == 0 && squash(allText(n)) == "" && !hasElement(n):
	default:
		o.add(depth, append([]string{n.Data}, shown(n)...)...)
		o.children(n, depth+1)
	}
}

func outline(t testing.TB, source string) string {
	t.Helper()
	root := &html.Node{Type: html.ElementNode, Data: "div", DataAtom: atom.Div}
	nodes, err := html.ParseFragment(strings.NewReader(source), root)
	if err != nil {
		t.Fatal(err)
	}
	for _, n := range nodes {
		root.AppendChild(n)
	}
	o := &outliner{}
	o.children(root, 0)
	return strings.Join(o.lines, "\n") + "\n"
}

// testHooks write what the outline needs to know.
func testHooks() Hooks {
	return Hooks{
		Code: func(block CodeBlock) (string, error) {
			info := []string{when(block.Language != "text", block.Language), when(block.Title != "", `title="`+block.Title+`"`),
				when(block.Numbers > 0, fmt.Sprintf("start=%d", block.Numbers)),
				when(len(block.Marked) > 0, "marked="+strings.ReplaceAll(strings.Trim(fmt.Sprint(block.Marked), "[]"), " ", ","))}
			info = slices.DeleteFunc(info, func(word string) bool { return word == "" })
			return `<div class="test-code" data-info="` + html.EscapeString(strings.Join(info, " ")) + `">` +
				html.EscapeString(strings.TrimRight(block.Text, " \n")) + "</div>", nil
		},
		Icon: func(name string) (string, bool) {
			return "<svg></svg>", strings.HasPrefix(name, "material-") || strings.HasPrefix(name, "octicons-") ||
				strings.HasPrefix(name, "fontawesome-") || strings.HasPrefix(name, "simple-")
		},
		Include: func(path string) (string, error) {
			text, err := os.ReadFile(filepath.Join("testdata", "snippets", filepath.FromSlash(path)))
			return string(text), err
		},
	}
}

var sets = readSets()

func readSets() map[string]map[string]map[string]any {
	source, err := os.ReadFile("testdata/extensions.yml")
	if err != nil {
		panic(err)
	}
	// Only Python knows these tags.
	source = regexp.MustCompile(`!!python/name:\S+`).ReplaceAll(source, []byte("python"))
	var lists map[string][]any
	if err := yaml.Unmarshal(source, &lists); err != nil {
		panic(err)
	}
	result := map[string]map[string]map[string]any{}
	for name, list := range lists {
		result[name] = map[string]map[string]any{}
		for _, entry := range list {
			switch entry := entry.(type) {
			case string:
				result[name][entry] = nil
			case map[string]any:
				for key, options := range entry {
					result[name][key], _ = options.(map[string]any)
				}
			}
		}
	}
	return result
}

// all has the extensions of all sets.
var all = func() map[string]map[string]any {
	result := map[string]map[string]any{}
	for _, name := range []string{"material", "blocks", "smart", "callouts"} {
		maps.Copy(result, sets[name])
	}
	return result
}()

var language = regexp.MustCompile(`(?m)^( *code) [^ =\n]+( |$)`)

func extensionsOf(name string) map[string]map[string]any {
	if set, ok := sets[name]; ok {
		return set
	}
	word, _, _ := strings.Cut(name, "-")
	return sets[word]
}

// TestPages compares the structure of our HTML with that of Python-Markdown and PyMdown. MARKDOWN_PAGES can name
// another folder.
func TestPages(t *testing.T) {
	folder := os.Getenv("MARKDOWN_PAGES")
	if folder == "" {
		folder = "testdata/pages"
	}
	files, _ := filepath.Glob(filepath.Join(folder, "*.md"))
	if len(files) == 0 {
		t.Fatal("There are no pages.")
	}
	for _, file := range files {
		name := strings.TrimSuffix(filepath.Base(file), ".md")
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			source, err := os.ReadFile(file)
			if err != nil {
				t.Fatal(err)
			}
			want, err := os.ReadFile(strings.TrimSuffix(file, ".md") + ".txt")
			if err != nil {
				t.Fatal(err)
			}
			// Git can write the files with the line ends of Windows.
			want = bytes.ReplaceAll(want, []byte("\r\n"), []byte("\n"))
			page := New(Options{Extensions: extensionsOf(name)}).Read(file, source, testHooks())
			got := outline(t, page.HTML)
			if os.Getenv("MARKDOWN_PAGES") != "" {
				// Pygments writes its own name for a language, or none.
				got, want = language.ReplaceAllString(got, "$1$2"), language.ReplaceAll(want, []byte("$1$2"))
			}
			if got != string(want) {
				t.Errorf("The structure is different.\n%s\nIssues: %v", difference(string(want), got), page.Issues)
			}
		})
	}
}

// difference shows the first lines that are not equal.
func difference(want, got string) string {
	a, b := strings.Split(want, "\n"), strings.Split(got, "\n")
	i := 0
	for i < len(a) && i < len(b) && a[i] == b[i] {
		i++
	}
	show := func(lines []string) string {
		return strings.Join(lines[min(max(i-6, 0), len(lines)):min(i+10, len(lines))], "\n")
	}
	return fmt.Sprintf("line %d\n--- want\n%s\n--- got\n%s", i+1, show(a), show(b))
}
