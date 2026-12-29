// Package markdown reads Markdown as MkDocs does, and writes HTML with the parts of Nodaic.
//
// The parser is goldmark. The rules for blocks and for text are those of Python-Markdown and PyMdown, because
// a MkDocs site is written for them. The folder testdata has pages with the structure that the real programs give.
package markdown

import (
	"fmt"
	"slices"

	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/text"
	"github.com/yuin/goldmark/util"
)

const (
	maxFile  = 1 << 20
	maxLine  = 1 << 18
	maxDepth = 64
	maxCells = 100_000
	// maxSnippets is for one page. Files that include each other twice double the work at each level.
	maxSnippets = 1000
	// maxDelimiters is for one paragraph. The time to pair them grows with the square of the number.
	maxDelimiters = 4000
	// maxFailures is for one paragraph: searches that go to its end and find nothing.
	maxFailures = 200
)

// Issue is a fault in a file, with the line from 1.
type Issue struct {
	Line    int
	Message string
}

// Heading is an entry of the contents of a page.
type Heading struct {
	ID    string
	Title string
	Level int
}

// Hooks are the parts of a page that need more than the text of the file. The hooks of one page run one after the
// other. An error becomes an issue with the line of the part. Without a hook, the page gets plain HTML.
type Hooks struct {
	// Code gives the HTML of a code block.
	Code func(block CodeBlock) (string, error)
	// InlineCode gives the HTML inside the code element for a code in a line of text that names its language.
	InlineCode func(language, text string) (string, error)
	// Diagram gives the HTML of a Mermaid text.
	Diagram func(text string) (string, error)
	// Icon gives the HTML of an icon, for example `material-check`. If it does not know the icon, the text stays.
	Icon func(name string) (html string, ok bool)
	// Link gives the address for the page. The destination is as in the file. `image` is true for a picture.
	Link func(destination string, image bool) (string, error)
	// RawLink does the same for raw HTML. MkDocs does not change such an address, so authors write it relative to
	// the address of the page and not to the file. Without this hook, Link gets it.
	RawLink func(destination string, image bool) (string, error)
	// Block gives the HTML for a link that is alone in a paragraph, for example a live example. The title is the
	// text of the link. If it is not such a link, it returns false.
	Block func(destination, title string) (html string, ok bool, err error)
	// Include gives the text of a file for a snippet.
	Include func(path string) (string, error)
}

// CodeBlock is a block of code with the options of its first line.
type CodeBlock struct {
	Language string
	Title    string
	Text     string
	// Numbers is the number of the first line, or 0 for no numbers.
	Numbers int
	// Marked lines count from 1, also if Numbers starts later.
	Marked []int
}

// Options are the settings from `mkdocs.yml` that change how a file is read.
type Options struct {
	// Extensions has the names from `markdown_extensions`, and their options.
	Extensions map[string]map[string]any
	// Annotate is true if the theme has the feature `content.code.annotate`. Then `# (1)!` in a code block is a link to
	// the list after it.
	Annotate bool
}

// Page is the result for one file.
type Page struct {
	// Meta is the front matter.
	Meta map[string]any
	// Title is from the front matter, or from the first heading of level 1. It is empty if there is none.
	Title string
	// HasTitle is true if the HTML has a heading of level 1 at any place, as Material looks for `<h1`.
	HasTitle bool
	// Headings are all headings in their order.
	Headings []Heading
	// IDs are the ids of all elements, also of the headings, and the names of `<a name>`. A link can go to each of them.
	IDs  []string
	HTML string
	// Text has the words of the page, for the search.
	Text   string
	Issues []Issue
}

// Reader reads pages. Many goroutines can use it at the same time.
type Reader struct {
	config
	parser parser.Parser
}

// New makes a reader for the extensions of a site.
func New(options Options) *Reader {
	r := &Reader{config: configure(options.Extensions)}
	r.annotate = options.Annotate
	r.parser = parser.NewParser(
		parser.WithBlockParsers(util.Prioritized(blockParser{}, 1)),
		parser.WithInlineParsers(util.Prioritized(inlineParser{&r.config}, 1)),
	)
	return r
}

// Unknown gives the extensions of the site that the reader does not have. Their marks stay in the text.
func (r *Reader) Unknown() []string { return r.unknown }

// page is the work on one file.
type page struct {
	*config
	Page
	hooks Hooks
	src   []byte
	lines []line
	// numbers has the line of the file for each line of src, if they differ.
	numbers []int
	first   int

	refs      map[string]reference
	abbrs     map[string]string
	notes     map[string]*box
	noteOrder []*box
	inline    inlineState
	usedIDs   map[string]bool
	idCounts  map[string]int
	tooDeep   bool
	// template is true if the author knows that the page has marks for a template.
	template   bool
	groupCount int
	// annotations is the number of code blocks with notes.
	annotations int
	// numbered is true if there is a figure with a number.
	numbered bool
}

type reference struct{ destination, title string }

func (p *page) issue(line int, format string, values ...any) {
	p.Issues = append(p.Issues, Issue{Line: max(line, 1), Message: fmt.Sprintf(format, values...)})
}

var pageKey = parser.NewContextKey()

// Read reads one file. The name is only for the messages of the caller.
func (r *Reader) Read(_ string, source []byte, hooks Hooks) Page {
	p := &page{config: &r.config, hooks: hooks}
	if !p.load(source) {
		return p.Page
	}
	context := parser.NewContext()
	context.Set(pageKey, p)
	root := r.parser.Parse(text.NewReader(p.src), parser.WithContext(context))
	p.render(root)
	slices.SortStableFunc(p.Issues, func(a, b Issue) int { return a.Line - b.Line })
	return p.Page
}
