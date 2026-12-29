package site

import (
	"fmt"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strings"

	"github.com/RandomCodeSpace/nodaic/cli/internal/props"
)

// Text is a page for a program that writes code: the Markdown, with the source of each example and with each property
// table as text.
type Text struct {
	// Path is the file without its ending: `components/actions/button`.
	Path        string
	Title       string
	Description string `json:",omitempty"`
	Headings    []string
	Text        string
}

var alone = regexp.MustCompile(`^\[([^\]]*)\]\(([^)\s]+)\)\s*$`)

// Texts gives all pages in the order of the navigation, and then the pages that are not in it.
func (s *Site) Texts() []Text {
	pages := append([]*Page{}, s.Pages...)
	place := map[*Page]int{}
	for _, page := range pages {
		if page.previous == nil && page.group != nil {
			for next, i := page, 0; next != nil; next, i = next.next, i+1 {
				place[next] = i
			}
		}
	}
	sort.SliceStable(pages, func(i, j int) bool {
		a, inA := place[pages[i]]
		b, inB := place[pages[j]]
		return inA && !inB || inA && inB && a < b
	})
	result := make([]Text, len(pages))
	each(len(pages), func(i int) {
		page := pages[i]
		result[i] = Text{
			Path: strings.TrimSuffix(page.File, path.Ext(page.File)), Title: page.Title, Description: page.Description,
			Text: s.expand(page),
		}
		for _, heading := range page.read.Headings {
			if heading.Level > 1 {
				result[i].Headings = append(result[i].Headings, heading.Title)
			}
		}
	})
	return result
}

func (s *Site) expand(page *Page) string {
	source := strings.ReplaceAll(string(page.source), "\r\n", "\n")
	if rest, ok := strings.CutPrefix(source, "---\n"); ok {
		if _, body, ok := strings.Cut(rest, "\n---\n"); ok {
			source = strings.TrimLeft(body, "\n")
		}
	}
	var out strings.Builder
	if !page.read.HasTitle {
		fmt.Fprintf(&out, "# %s\n\n", page.Title)
		if page.Description != "" {
			out.WriteString(page.Description + "\n\n")
		}
	}
	fence := ""
	for line := range strings.Lines(source) {
		text := strings.TrimRight(line, "\n")
		switch mark := strings.TrimLeft(text, " "); {
		case fence != "":
			if strings.HasPrefix(mark, fence) && strings.Trim(mark, fence[:1]+" ") == "" {
				fence = ""
			}
		case strings.HasPrefix(mark, "```") || strings.HasPrefix(mark, "~~~"):
			fence = mark[:len(mark)-len(strings.TrimLeft(mark, mark[:1]))]
		default:
			if link := alone.FindStringSubmatch(text); link != nil {
				if block, ok := s.source(page, link[1], link[2]); ok {
					out.WriteString(block + "\n")
					continue
				}
			}
		}
		out.WriteString(line)
	}
	return strings.TrimSpace(out.String()) + "\n"
}

// source gives the text for a link to an example or to a property type.
func (s *Site) source(page *Page, title, raw string) (string, bool) {
	target, name, _ := strings.Cut(raw, "#")
	if extension := path.Ext(target); extension != ".tsx" && extension != ".ts" {
		return "", false
	}
	file := filepath.Join(s.Config.Docs, filepath.FromSlash(path.Dir(page.File)), filepath.FromSlash(target))
	if name != "" {
		if s.Config.Nodaic.Components == "" {
			return "", false
		}
		rows, err := props.Read(s.Config.Nodaic.Components, file, name)
		if err != nil {
			return "", false
		}
		var out strings.Builder
		fmt.Fprintf(&out, "%s:\n", name)
		for _, row := range rows {
			fmt.Fprintf(&out, "- `%s` (`%s`", row.Name, row.Type)
			if row.Required {
				out.WriteString(", required")
			}
			if row.Initial != "" {
				fmt.Fprintf(&out, ", default `%s`", row.Initial)
			}
			out.WriteString(")")
			if row.Comment != "" {
				out.WriteString(": " + row.Comment)
			}
			out.WriteString("\n")
		}
		return out.String(), true
	}
	folder := s.Config.Nodaic.Examples
	if folder == "" || !strings.HasPrefix(file, folder+string(filepath.Separator)) {
		return "", false
	}
	code, err := os.ReadFile(file)
	if err != nil {
		return "", false
	}
	return fmt.Sprintf("Example: %s\n\n```tsx\n%s\n```\n", title, strings.TrimSpace(string(code))), true
}
