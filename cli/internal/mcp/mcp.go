// Package mcp answers the questions of a coding agent about Nodaic and about the site in the present folder. It uses
// only the standard input and output, and never the network.
package mcp

import (
	"context"
	"fmt"
	"slices"
	"sort"
	"strings"
	"sync"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/RandomCodeSpace/nodaic/cli/internal/site"
	"github.com/RandomCodeSpace/nodaic/cli/internal/system"
)

const instructions = `Nodaic is a React design system with two looks, Paper and Transit. This server has its complete documentation, for exactly this version, and works offline.

How to work with it:
1. Call "find" with what the user interface must do, for example "select one of many people".
2. "read" the page. It has the source of examples and all properties. "read" also takes the name of a part, such as "Combobox".
3. "list" gives all components, icons, tokens and packages, if you need an overview or a color.
4. Write the code, and call "check_code" with it. Correct what it finds. Do not guess a component or a property.

Rules that are true everywhere: load the styles one time at the start of the application (page nodaic/start). The design of each component is fixed. A "className" can change only its layout: the place, the size and the margin. There is no "style" property. Select the design with properties such as "variant" and "tone". For your own elements, take colors, spaces and fonts from the tokens "--nd-…". A diagram is Mermaid text (page nodaic/mermaid).`

const own = `

In this folder there is a documentation site. Its pages start with "site/". After you change a page, call "check".`

// Options are the parts that the server answers from.
type Options struct {
	Version string
	// Nodaic are the pages of the design system.
	Nodaic []site.Text
	// System has all parts of the design system.
	System *system.System
	// ReadCode gives the imports and the elements of code, for the check.
	ReadCode func(code string) (string, error)
	// Site gives the pages and the faults of the site in the present folder. It is nil if there is no site.
	Site func() ([]site.Text, []site.Fault, error)
	// Diagram gives an error if a Mermaid text is wrong.
	Diagram func(text string) error
}

// Run answers until the agent closes the connection.
func Run(ctx context.Context, options Options) error {
	return New(options).Run(ctx, &mcp.StdioTransport{})
}

// New makes the server.
func New(options Options) *mcp.Server {
	text := instructions
	if options.Site != nil {
		text += own
	}
	server := mcp.NewServer(
		&mcp.Implementation{Name: "nodaic", Title: "Nodaic", Version: options.Version},
		&mcp.ServerOptions{Instructions: text},
	)
	s := &source{options: options}
	s.nodaic = index("nodaic/", options.Nodaic)
	no := false
	hints := func(title string) *mcp.ToolAnnotations {
		return &mcp.ToolAnnotations{Title: title, ReadOnlyHint: true, IdempotentHint: true, OpenWorldHint: &no}
	}

	mcp.AddTool(server, &mcp.Tool{
		Name:        "find",
		Description: "Find components, patterns and guides of the Nodaic design system, and pages of the documentation site in this folder. Gives the path, the title and a short text of the best pages.",
		Annotations: hints("Find a page"),
	}, func(_ context.Context, _ *mcp.CallToolRequest, in findInput) (*mcp.CallToolResult, any, error) {
		answer, err := s.find(in)
		return reply(answer), nil, err
	})
	mcp.AddTool(server, &mcp.Tool{
		Name:        "read",
		Description: "Read one page as Markdown: how to use a component, the source of its examples, and all of its properties with their types and defaults. Or give the name of a component, hook, icon or function to get its import and its properties.",
		Annotations: hints("Read a page"),
	}, func(_ context.Context, _ *mcp.CallToolRequest, in readInput) (*mcp.CallToolResult, any, error) {
		answer, err := s.read(in)
		return reply(answer), nil, err
	})
	mcp.AddTool(server, &mcp.Tool{
		Name:        "list",
		Description: "List a complete part of the design system: all components with their package, all icons, all tokens (colors, spaces, radius, fonts, sizes, for both looks, light and dark), or all packages with their style files.",
		Annotations: hints("List components, icons or tokens"),
	}, func(_ context.Context, _ *mcp.CallToolRequest, in listInput) (*mcp.CallToolResult, any, error) {
		answer, err := s.list(in)
		return reply(answer), nil, err
	})
	mcp.AddTool(server, &mcp.Tool{
		Name:        "check_code",
		Description: "Check React code (TSX or JSX) that uses Nodaic. Finds components and properties that do not exist, values that are not possible, missing properties, wrong imports, classes that try to change the design, and colors that do not come from a token. Give a complete file with its imports.",
		Annotations: hints("Check code"),
	}, func(_ context.Context, _ *mcp.CallToolRequest, in codeInput) (*mcp.CallToolResult, any, error) {
		answer, err := s.checkCode(in)
		return reply(answer), nil, err
	})
	mcp.AddTool(server, &mcp.Tool{
		Name:        "check_diagram",
		Description: "Check a Mermaid text. Gives the line and the reason if it is wrong. Use it before you put a diagram into a page or into code.",
		Annotations: hints("Check a diagram"),
	}, func(_ context.Context, _ *mcp.CallToolRequest, in diagramInput) (*mcp.CallToolResult, any, error) {
		if err := options.Diagram(in.Text); err != nil {
			return reply("Wrong: " + err.Error()), nil, nil
		}
		return reply("The diagram is correct."), nil, nil
	})
	if options.Site != nil {
		mcp.AddTool(server, &mcp.Tool{
			Name:        "check",
			Description: "Check the documentation site in this folder: wrong links, missing files, wrong diagrams and examples. Gives the file, the line and the reason of each fault.",
			Annotations: hints("Check the site"),
		}, func(context.Context, *mcp.CallToolRequest, struct{}) (*mcp.CallToolResult, any, error) {
			answer, err := s.check()
			return reply(answer), nil, err
		})
	}
	return server
}

type findInput struct {
	Query string `json:"query" jsonschema:"some words, in English for Nodaic, for example: choose a date range"`
	Limit int    `json:"limit,omitempty" jsonschema:"the largest number of pages, 1 to 20. The normal number is 8"`
}

type readInput struct {
	Path    string `json:"path" jsonschema:"the path from find, for example nodaic/components/forms/select, or a name such as Combobox"`
	Section string `json:"section,omitempty" jsonschema:"only the part below this heading"`
}

type listInput struct {
	What   string `json:"what" jsonschema:"components, icons, tokens or packages"`
	Filter string `json:"filter,omitempty" jsonschema:"only names or groups with this text, for example: accent"`
}

type codeInput struct {
	Code string `json:"code" jsonschema:"the complete file"`
}

type diagramInput struct {
	Text string `json:"text" jsonschema:"the Mermaid text, without the three backticks"`
}

func reply(text string) *mcp.CallToolResult {
	return &mcp.CallToolResult{Content: []mcp.Content{&mcp.TextContent{Text: text}}}
}

type source struct {
	options Options
	nodaic  []entry
	mutex   sync.Mutex
}

// entry is a page with the words for the search.
type entry struct {
	path  string
	page  site.Text
	words map[string]int
}

func index(prefix string, pages []site.Text) []entry {
	result := make([]entry, len(pages))
	for i, page := range pages {
		words := map[string]int{}
		count := func(text string, weight int) {
			for _, word := range site.Words(text) {
				words[word] = min(words[word]+weight, 60)
			}
		}
		count(page.Title, 30)
		count(strings.ReplaceAll(page.Path, "/", " "), 10)
		count(page.Description, 12)
		for _, heading := range page.Headings {
			count(heading, 6)
		}
		count(page.Text, 1)
		result[i] = entry{path: prefix + page.Path, page: page, words: words}
	}
	return result
}

// entries gives all pages. The site is read again, because the agent changes it.
func (s *source) entries() ([]entry, error) {
	if s.options.Site == nil {
		return s.nodaic, nil
	}
	s.mutex.Lock()
	defer s.mutex.Unlock()
	pages, _, err := s.options.Site()
	if err != nil {
		// The agent can still ask about Nodaic while the site is wrong. `check` says what is wrong.
		return s.nodaic, nil //nolint:nilerr // see above
	}
	return append(slices.Clone(s.nodaic), index("site/", pages)...), nil
}

func (s *source) find(in findInput) (string, error) {
	limit := in.Limit
	if limit <= 0 {
		limit = 8
	}
	limit = min(limit, 20)
	entries, err := s.entries()
	if err != nil {
		return "", err
	}
	words := site.Words(in.Query)
	if len(words) == 0 {
		return "", fmt.Errorf("give some words to find")
	}
	// A word that is on most pages says little.
	weight := make([]float64, len(words))
	for i, word := range words {
		pages := 0
		for _, entry := range entries {
			if entry.score(word) > 0 {
				pages++
			}
		}
		if pages > 0 {
			weight[i] = 1 / float64(pages)
		}
	}
	type hit struct {
		entry entry
		score float64
	}
	var hits []hit
	for _, entry := range entries {
		score, found := 0.0, 0
		for i, word := range words {
			if value := entry.score(word); value > 0 {
				score += float64(value) * weight[i]
				found++
			}
		}
		if found > 0 {
			// A page with all words is better than a page with one word many times.
			hits = append(hits, hit{entry, score * float64(found) / float64(len(words))})
		}
	}
	if len(hits) == 0 {
		return "No page has these words. Try a different word, for example the kind of control: select, table, dialog, date.", nil
	}
	sort.SliceStable(hits, func(i, j int) bool { return hits[i].score > hits[j].score })
	var out strings.Builder
	for _, hit := range hits[:min(limit, len(hits))] {
		fmt.Fprintf(&out, "- %s: %s", hit.entry.path, hit.entry.page.Title)
		if hit.entry.page.Description != "" {
			out.WriteString(". " + hit.entry.page.Description)
		}
		out.WriteString("\n")
	}
	return out.String(), nil
}

// score also finds the start of a word, and `dates` for `date`.
func (e entry) score(word string) int {
	if value := e.words[word]; value > 0 {
		return value * 2
	}
	best := 0
	for name, value := range e.words {
		if len(word) > 2 && strings.HasPrefix(name, word) || len(name) > 3 && len(word)-len(name) < 3 && strings.HasPrefix(word, name) {
			best = max(best, value)
		}
	}
	return best
}

// The largest answer. An agent pays for each letter, and most pages are much smaller.
const most = 40_000

func (s *source) read(in readInput) (string, error) {
	entries, err := s.entries()
	if err != nil {
		return "", err
	}
	wanted := strings.TrimSuffix(strings.Trim(strings.TrimSpace(in.Path), "/"), ".md")
	for _, entry := range entries {
		if !strings.EqualFold(entry.path, wanted) && !strings.EqualFold(entry.page.Path, wanted) {
			continue
		}
		text := entry.page.Text
		if in.Section != "" {
			part, ok := section(text, in.Section)
			if !ok {
				return "", fmt.Errorf("%s has no section %q. It has: %s", entry.path, in.Section, strings.Join(entry.page.Headings, "; "))
			}
			text = part
		}
		if len(text) > most {
			cut := strings.LastIndex(text[:most], "\n")
			text = text[:cut] + "\n\n(The page is longer. Read one section: " + strings.Join(entry.page.Headings, "; ") + ")\n"
		}
		return text, nil
	}
	name := wanted[strings.LastIndex(wanted, "/")+1:]
	if pack, part, ok := s.options.System.Part(name); ok {
		return system.Card(pack, part), nil
	}
	near, err := s.find(findInput{Query: strings.NewReplacer("/", " ", "-", " ").Replace(wanted), Limit: 5})
	if err != nil {
		return "", fmt.Errorf("there is no page %q", in.Path)
	}
	return "", fmt.Errorf("there is no page %q. The nearest pages:\n%s", in.Path, near)
}

// section gives a heading with all that is below it.
func section(text, name string) (string, bool) {
	level, fence := 0, false
	var out strings.Builder
	for line := range strings.Lines(text) {
		if strings.HasPrefix(line, "```") {
			fence = !fence
		}
		if !fence && strings.HasPrefix(line, "#") {
			title := strings.TrimLeft(line, "#")
			depth := len(line) - len(title)
			if level > 0 && depth <= level {
				break
			}
			if level == 0 && strings.EqualFold(strings.TrimSpace(title), strings.TrimSpace(name)) {
				level = depth
			}
		}
		if level > 0 {
			out.WriteString(line)
		}
	}
	return out.String(), level > 0
}

func (s *source) check() (string, error) {
	s.mutex.Lock()
	defer s.mutex.Unlock()
	pages, faults, err := s.options.Site()
	if err != nil {
		return "", err
	}
	if len(faults) == 0 {
		return fmt.Sprintf("All %d pages are correct.", len(pages)), nil
	}
	var out strings.Builder
	fmt.Fprintf(&out, "%d faults:\n", len(faults))
	for _, fault := range faults[:min(100, len(faults))] {
		out.WriteString("- " + fault.Error() + "\n")
	}
	return out.String(), nil
}

func (s *source) list(in listInput) (string, error) {
	filter := strings.ToLower(strings.TrimSpace(in.Filter))
	has := func(texts ...string) bool { return strings.Contains(strings.ToLower(strings.Join(texts, " ")), filter) }
	var out strings.Builder
	switch in.What {
	case "packages":
		for _, pack := range s.options.System.Packages {
			fmt.Fprintf(&out, "- %s: %d parts", pack.Name, len(pack.Parts))
			if pack.Styles != "" {
				out.WriteString(". Styles: " + pack.Styles)
			}
			out.WriteString("\n")
		}
		out.WriteString("\nLoad @nodaic/ui/styles.css first, then one look (@nodaic/ui/paper.css or transit.css) and its fonts (paper-fonts.css or transit-fonts.css), and then the styles of the other packages.\n")
	case "components", "icons":
		for _, pack := range s.options.System.Packages {
			var names []string
			for _, part := range pack.Parts {
				if (part.Kind == "icon") == (in.What == "icons") && has(part.Name, part.Page) {
					name := part.Name
					if part.Kind != "component" && part.Kind != "icon" {
						name += " (" + part.Kind + ")"
					}
					names = append(names, name)
				}
			}
			if names != nil {
				fmt.Fprintf(&out, "%s: %s\n", pack.Name, strings.Join(names, ", "))
			}
		}
	case "tokens":
		group := ""
		for _, token := range s.options.System.Tokens {
			if !has(token.Name, token.Group) {
				continue
			}
			if token.Group != group {
				group = token.Group
				out.WriteString("\n" + group + "\n")
			}
			if token.Value != "" {
				fmt.Fprintf(&out, "%s: %s\n", token.Name, token.Value)
				continue
			}
			looks := token.Looks
			paper, transit := looks[0], looks[2]
			if looks[0] != looks[1] {
				paper += " / " + looks[1]
			}
			if looks[2] != looks[3] {
				transit += " / " + looks[3]
			}
			fmt.Fprintf(&out, "%s: Paper %s; Transit %s\n", token.Name, paper, transit)
		}
		if out.Len() > 0 {
			return "Use a token as var(--nd-…). Two values are for light / dark.\n" + out.String(), nil
		}
	default:
		return "", fmt.Errorf("what must be components, icons, tokens or packages")
	}
	if out.Len() == 0 {
		return "Nothing has the text " + in.Filter + ".", nil
	}
	return out.String(), nil
}

func (s *source) checkCode(in codeInput) (string, error) {
	if len(in.Code) > 1<<20 {
		return "", fmt.Errorf("the code is too large. Give one file")
	}
	faults, err := s.options.System.Check(in.Code, s.options.ReadCode)
	if err != nil {
		return "", err
	}
	if len(faults) == 0 {
		return "The code fits to Nodaic. This check does not replace the types: run also the type check of the project.", nil
	}
	var out strings.Builder
	fmt.Fprintf(&out, "%d faults:\n", len(faults))
	for _, fault := range faults {
		fmt.Fprintf(&out, "- line %d: %s\n", fault.Line, fault.Message)
	}
	return out.String(), nil
}
