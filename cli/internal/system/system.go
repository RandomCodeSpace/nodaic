// Package system knows the parts of the design system: the components, the hooks, the icons and the tokens of all
// packages. It reads them from the source, so the lists are always complete.
package system

import (
	"fmt"
	"path"
	"path/filepath"
	"regexp"
	"slices"
	"sort"
	"strings"

	"github.com/RandomCodeSpace/nodaic/cli/internal/input"
	"github.com/RandomCodeSpace/nodaic/cli/internal/props"
	"github.com/RandomCodeSpace/nodaic/cli/internal/site"
)

// System is the complete design system of one version.
type System struct {
	Packages []Package
	Tokens   []Token
}

// Package is a package on npm, or a second entry of it such as `@nodaic/graph/layout`.
type Package struct {
	Name string
	// Styles is the style file to load, if the package has one.
	Styles string `json:",omitempty"`
	Parts  []Part
}

// Part is something that an application can import.
type Part struct {
	Name string
	// Kind is `component`, `hook`, `icon`, `function` or `value`.
	Kind string
	// Page is the path of its page, without `nodaic/`.
	Page  string           `json:",omitempty"`
	Props []props.Property `json:",omitempty"`
}

// Token is a variable of the CSS. A token of both looks has the four values. A token without a look has one value.
type Token struct {
	Name  string
	Group string `json:",omitempty"`
	Value string `json:",omitempty"`
	// Light and dark of Paper, and light and dark of Transit
	Looks [4]string `json:",omitzero"`
}

var (
	list     = regexp.MustCompile(`(?s)export (type )?\{([^}]*)\} from '([^']+)'`)
	star     = regexp.MustCompile(`export \* from '([^']+)'`)
	own      = regexp.MustCompile(`(?m)^export (?:async )?(const|function|class) (?:\{ ([^}]*) \}|(\w+))`)
	comment  = regexp.MustCompile(`(?s)/\*.*?\*/`)
	variable = regexp.MustCompile(`(?s)(/\*.*?\*/)|(--nd-[\w-]+):\s*([^;]+);`)
)

// Read finds all parts in the folder `packages` of the repository.
func Read(folder string, pages []site.Text) (*System, error) {
	s := &System{}
	for _, entry := range []struct{ name, file, styles string }{
		{"@nodaic/ui", "ui/src/index.ts", "@nodaic/ui/styles.css"},
		{"@nodaic/graph", "graph/src/index.ts", "@nodaic/graph/styles.css"},
		{"@nodaic/graph/layout", "graph/src/layout.ts", ""},
		{"@nodaic/graph/mermaid", "graph/src/mermaid/index.ts", "@nodaic/graph/styles.css"},
		{"@nodaic/graph/charts", "graph/src/charts/index.ts", "@nodaic/graph/styles.css"},
		{"@nodaic/table", "table/src/index.ts", "@nodaic/table/styles.css"},
		{"@nodaic/table/answer", "table/src/answer/index.ts", "@nodaic/table/answer.css"},
		{"@nodaic/table/cells", "table/src/cells.ts", "@nodaic/table/cells.css"},
		{"@nodaic/dates", "dates/src/index.ts", "@nodaic/dates/styles.css"},
		{"@nodaic/chat", "chat/src/index.ts", "@nodaic/chat/styles.css"},
		{"@nodaic/chat/next", "chat/src/next.ts", "@nodaic/chat/styles.css"},
		{"@nodaic/chat/markdown", "chat/src/markdown.ts", "@nodaic/chat/styles.css"},
	} {
		parts, err := exports(folder, entry.file)
		if err != nil {
			return nil, err
		}
		pack := Package{Name: entry.name, Styles: entry.styles}
		for _, name := range sorted(parts) {
			part := Part{Name: name, Kind: kind(name)}
			if part.Kind == "component" {
				part.Page = pageOf(name, entry.name, pages)
				// Some components have only the properties of an HTML element.
				if rows, err := props.Read(folder, parts[name], name+"Props"); err == nil {
					part.Props = s.inherited(folder, parts[name], name+"Props", rows)
				}
			}
			pack.Parts = append(pack.Parts, part)
		}
		s.Packages = append(s.Packages, pack)
	}
	var err error
	s.Tokens, err = tokens(folder)
	return s, err
}

// inherited adds the properties from a component of a different package. The property table of a page leaves them out,
// because the page has a second table for them.
func (s *System) inherited(folder, file, name string, rows []props.Property) []props.Property {
	content, err := input.Read(filepath.Join(folder, filepath.FromSlash(file)))
	if err != nil {
		return rows
	}
	head := regexp.MustCompile(`(?s)(?:interface|type) ` + name + `\b(.*?)\{\n`).FindSubmatch(content)
	if head == nil {
		return rows
	}
	from := regexp.MustCompile(`(?s)import [^;]*from '@nodaic/ui'`).Find(content)
	for _, base := range regexp.MustCompile(`\b(\w+)Props\b`).FindAllSubmatch(head[1], -1) {
		if !strings.Contains(string(from), string(base[0])) {
			continue
		}
		_, part, ok := s.Part(string(base[1]))
		if !ok {
			continue
		}
		for _, row := range part.Props {
			known := slices.ContainsFunc(rows, func(own props.Property) bool { return own.Name == row.Name })
			if !known && !strings.Contains(string(head[1]), "'"+row.Name+"'") {
				rows = append(rows, row)
			}
		}
	}
	return rows
}

// exports gives the names of a file, and the file where each one is.
func exports(folder, file string) (map[string]string, error) {
	content, err := input.Read(filepath.Join(folder, filepath.FromSlash(file)))
	if err != nil {
		return nil, err
	}
	source := comment.ReplaceAllString(string(content), "")
	names := map[string]string{}
	for _, found := range own.FindAllStringSubmatch(source, -1) {
		if found[3] != "" {
			names[found[3]] = file
			continue
		}
		// `export const { Translation, useWords } = …`, also with a new name after a colon
		for name := range strings.SplitSeq(found[2], ",") {
			if _, second, ok := strings.Cut(name, ":"); ok {
				name = second
			}
			names[strings.TrimSpace(name)] = file
		}
	}
	for _, found := range star.FindAllStringSubmatch(source, -1) {
		inside, err := exports(folder, path.Join(path.Dir(file), found[1]))
		if err != nil {
			return nil, err
		}
		for name, from := range inside {
			names[name] = from
		}
	}
	for _, found := range list.FindAllStringSubmatch(source, -1) {
		if found[1] != "" {
			continue
		}
		for name := range strings.SplitSeq(found[2], ",") {
			name = strings.TrimSpace(name)
			if name == "" || strings.HasPrefix(name, "type ") {
				continue
			}
			if _, second, ok := strings.Cut(name, " as "); ok {
				name = second
			}
			names[name] = path.Join(path.Dir(file), found[3])
		}
	}
	delete(names, "")
	return names, nil
}

func kind(name string) string {
	switch {
	case strings.HasSuffix(name, "Icon"):
		return "icon"
	case strings.HasPrefix(name, "use"):
		return "hook"
	case strings.HasSuffix(strings.ToLower(name), "english"):
		return "value"
	case name[0] >= 'A' && name[0] <= 'Z':
		return "component"
	}
	return "function"
}

// pageOf finds the page with the property table of a component, or a page with an example that imports it.
func pageOf(name, pack string, pages []site.Text) string {
	table := "\n" + name + "Props:\n"
	for _, page := range pages {
		if strings.Contains(page.Text, table) {
			return page.Path
		}
	}
	use := regexp.MustCompile(`(?s)import \{[^}]*\b` + name + `\b[^}]*\} from '` + regexp.QuoteMeta(pack) + `'`)
	// A page with few imports is about this component. A page with many ones only uses it.
	best, least := "", 1<<30
	for _, page := range pages {
		if found := use.FindString(page.Text); found != "" && strings.Count(found, ",") < least {
			best, least = page.Path, strings.Count(found, ",")
		}
	}
	return best
}

func tokens(folder string) ([]Token, error) {
	var result []Token
	place := map[string]int{}
	read := func(file string, set func(token *Token, value string)) error {
		content, err := input.Read(filepath.Join(folder, "ui/src", file))
		if err != nil {
			return err
		}
		group := ""
		for _, found := range variable.FindAllStringSubmatch(string(content), -1) {
			if found[1] != "" {
				group = strings.Join(strings.Fields(strings.Trim(found[1], "/* \n")), " ")
				continue
			}
			i, ok := place[found[2]]
			if !ok {
				i = len(result)
				place[found[2]] = i
				result = append(result, Token{Name: found[2], Group: group})
			}
			set(&result[i], strings.Join(strings.Fields(found[3]), " "))
		}
		return nil
	}
	if err := read("styles/base.css", func(token *Token, value string) {
		// The first value is the normal one. The others are for a finger, or for less movement.
		if token.Value == "" {
			token.Value, token.Group = value, "The same in both looks"
		}
	}); err != nil {
		return nil, err
	}
	for i, look := range []string{"paper", "transit"} {
		if err := read("looks/"+look+".css", func(token *Token, value string) {
			if token.Looks[i*2] == "" {
				token.Looks[i*2], token.Looks[i*2+1] = schemes(value)
			}
		}); err != nil {
			return nil, err
		}
	}
	return result, nil
}

// schemes gives the value for light and for dark: `0 0 0 1px light-dark(#fff, #000)` has two values.
func schemes(value string) (light, dark string) {
	const name = "light-dark("
	for {
		start := strings.Index(value, name)
		if start < 0 {
			return light + value, dark + value
		}
		light, dark = light+value[:start], dark+value[:start]
		value = value[start+len(name):]
		depth, comma := 1, -1
		for i, letter := range value {
			switch letter {
			case '(':
				depth++
			case ')':
				depth--
			case ',':
				if depth == 1 && comma < 0 {
					comma = i
				}
			}
			if depth == 0 {
				if comma < 0 {
					return light + value, dark + value
				}
				light += strings.TrimSpace(value[:comma])
				dark += strings.TrimSpace(value[comma+1 : i])
				value = value[i+1:]
				break
			}
		}
		if depth != 0 {
			return light + value, dark + value
		}
	}
}

// Part finds a part by its name, in the order of the packages.
func (s *System) Part(name string) (Package, Part, bool) {
	for _, pack := range s.Packages {
		if i := slices.IndexFunc(pack.Parts, func(part Part) bool { return part.Name == name }); i >= 0 {
			return pack, pack.Parts[i], true
		}
	}
	return Package{}, Part{}, false
}

// Card is a short text about a component: how to import it, its page, and its own properties.
func Card(pack Package, part Part) string {
	var out strings.Builder
	fmt.Fprintf(&out, "# %s (%s)\n\n```tsx\nimport { %s } from '%s';\n```\n\n", part.Name, part.Kind, part.Name, pack.Name)
	if pack.Styles != "" {
		fmt.Fprintf(&out, "Styles, one time in the application: `%s`\n", pack.Styles)
	}
	if part.Page != "" {
		fmt.Fprintf(&out, "Page: nodaic/%s\n", part.Page)
	}
	if part.Kind != "component" {
		return out.String()
	}
	if len(part.Props) == 0 {
		out.WriteString("\nIt has only the properties of its HTML element.\n")
		return out.String()
	}
	out.WriteString("\nIts own properties. It also takes the normal ones of its HTML element, such as `className` and `aria-label`.\n\n")
	out.WriteString(props.Text(part.Props))
	return out.String()
}

func sorted(values map[string]string) []string {
	names := make([]string, 0, len(values))
	for name := range values {
		names = append(names, name)
	}
	sort.Strings(names)
	return names
}
