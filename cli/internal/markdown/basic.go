package markdown

import (
	"bytes"
	"strings"

	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/extension"
	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/text"
	"sync"
)

// Reader is only a place holder. The package with the complete MkDocs dialect replaces this file.
type Reader struct{ pool sync.Pool }

func New(Options) *Reader {
	return &Reader{pool: sync.Pool{New: func() any {
		return goldmark.New(goldmark.WithExtensions(extension.GFM, extension.Footnote, extension.DefinitionList), goldmark.WithParserOptions(parser.WithAutoHeadingID()))
	}}}
}

func (r *Reader) Read(_ string, source []byte, hooks Hooks) Page {
	md := r.pool.Get().(goldmark.Markdown)
	defer r.pool.Put(md)
	page := Page{Meta: map[string]any{}}
	doc := md.Parser().Parse(text.NewReader(source))
	var words strings.Builder
	_ = ast.Walk(doc, func(node ast.Node, in bool) (ast.WalkStatus, error) {
		if !in {
			return ast.WalkContinue, nil
		}
		switch node := node.(type) {
		case *ast.Heading:
			id, _ := node.AttributeString("id")
			raw, _ := id.([]byte)
			heading := Heading{ID: string(raw), Title: string(node.Text(source)), Level: node.Level}
			page.Headings = append(page.Headings, heading)
			if page.Title == "" && node.Level == 1 {
				page.Title, page.HasTitle = heading.Title, node.PreviousSibling() == nil
			}
		case *ast.Link:
			if hooks.Link != nil {
				if to, err := hooks.Link(string(node.Destination), false); err != nil {
					page.Issues = append(page.Issues, Issue{1, err.Error()})
				} else {
					node.Destination = []byte(to)
				}
			}
		case *ast.Paragraph:
			if link, ok := node.FirstChild().(*ast.Link); ok && link.NextSibling() == nil && hooks.Block != nil {
				if out, ok, err := hooks.Block(string(link.Destination), string(link.Text(source))); err != nil {
					page.Issues = append(page.Issues, Issue{1, err.Error()})
				} else if ok {
					raw := ast.NewString([]byte(out))
					raw.SetCode(true)
					node.ReplaceChild(node, link, raw)
					return ast.WalkSkipChildren, nil
				}
			}
		case *ast.FencedCodeBlock:
			if string(node.Language(source)) == "mermaid" && hooks.Diagram != nil {
				var text bytes.Buffer
				for i := range node.Lines().Len() {
					line := node.Lines().At(i)
					text.Write(line.Value(source))
				}
				if out, err := hooks.Diagram(text.String()); err != nil {
					page.Issues = append(page.Issues, Issue{1, err.Error()})
				} else {
					raw := ast.NewString([]byte(out))
					raw.SetCode(true)
					box := ast.NewParagraph()
					box.AppendChild(box, raw)
					node.Parent().ReplaceChild(node.Parent(), node, box)
				}
				return ast.WalkSkipChildren, nil
			}
		case *ast.Text:
			words.Write(node.Segment.Value(source))
			words.WriteByte(' ')
		}
		return ast.WalkContinue, nil
	})
	var out bytes.Buffer
	_ = md.Renderer().Render(&out, source, doc)
	page.HTML, page.Text = out.String(), words.String()
	return page
}
