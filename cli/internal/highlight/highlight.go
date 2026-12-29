// Package highlight gives the words of a code block their classes. The look gives the classes their colors.
package highlight

import (
	"html"
	"strconv"
	"strings"
	"sync"

	"github.com/RandomCodeSpace/nodaic/cli/internal/markdown"
	"github.com/alecthomas/chroma/v2"
	"github.com/alecthomas/chroma/v2/lexers"
)

// Unknown languages must be cheap too. Get otherwise tries every file pattern.
var languages = func() map[string]chroma.Lexer {
	m := map[string]chroma.Lexer{}
	for _, name := range lexers.Names(true) {
		m[strings.ToLower(name)] = lexers.Get(name)
	}
	m["jsonc"] = m["json"]
	m["sh-session"] = m["bash-session"]
	return m
}()

func class(t chroma.TokenType, value, previous, next string) string {
	switch t {
	case chroma.KeywordConstant, chroma.NameConstant, chroma.GenericDeleted:
		return "constant"
	case chroma.NameTag:
		if len(value) > 0 && value[0] >= 'A' && value[0] <= 'Z' {
			return "constant"
		}
		return "string-expression"
	case chroma.NameOther:
		if strings.HasPrefix(next, "(") || previous == ":" && len(value) > 0 && value[0] >= 'A' && value[0] <= 'Z' {
			return "function"
		}
	case chroma.GenericPrompt:
		return "parameter"
	case chroma.NameAttribute, chroma.NameBuiltin, chroma.GenericHeading:
		return "function"
	case chroma.StringInterpol, chroma.StringEscape:
		return "string-expression"
	case chroma.GenericInserted:
		return "string"
	case chroma.Operator, chroma.OperatorWord, chroma.NameKeyword, chroma.GenericSubheading:
		return "keyword"
	}
	switch t.SubCategory() {
	case chroma.NameFunction:
		return "function"
	case chroma.NameVariable:
		return "parameter"
	case chroma.LiteralString:
		return "string"
	case chroma.LiteralNumber:
		return "constant"
	}
	switch t.Category() {
	case chroma.Keyword:
		return "keyword"
	case chroma.Comment:
		return "comment"
	}
	return ""
}

const (
	maxBlock = 32 << 10
	maxLine  = 4096
)

// HTML returns the escaped contents of a code element. Oversize examples
// stay readable and copyable without passing them to a regular expression.
func HTML(language, source string) (string, bool) {
	lexer, ok := languages[strings.ToLower(language)]
	if !ok || len(source) > maxBlock {
		return html.EscapeString(source), ok
	}
	for line := range strings.SplitSeq(source, "\n") {
		if len(line) > maxLine {
			return html.EscapeString(source), true
		}
	}
	// The same example can occur on many pages. Do not hold the cache
	// lock while Chroma works on other blocks.
	key := snippet{lexer.Config().Name, source}
	cache.Lock()
	code, found := cache.items[key]
	cache.Unlock()
	if !found {
		code = render(lexer, source)
		cache.Lock()
		if existing, ok := cache.items[key]; ok {
			cache.Unlock()
			return existing, true
		}
		if cache.size+len(source)+len(code) > 4<<20 || len(cache.items) >= 1024 {
			clear(cache.items)
			cache.size = 0
		}
		key.text = strings.Clone(source)
		cache.items[key] = code
		cache.size += len(source) + len(code)
		cache.Unlock()
	}
	return code, true
}

type snippet struct{ language, text string }

var cache = struct {
	sync.Mutex
	items map[snippet]string
	size  int
}{items: make(map[snippet]string)}

func render(lexer chroma.Lexer, source string) string {
	state := "root"
	language := lexer.Config().Name
	if language == "HTTP" {
		// A header example can omit the request or status line.
		if key, _, ok := strings.Cut(source, ":"); ok && !strings.ContainsAny(key, " \t\r\n") {
			state = "headers"
		}
	}
	next, err := lexer.Tokenise(&chroma.TokeniseOptions{State: state}, source)
	if err != nil {
		return html.EscapeString(source)
	}
	var b strings.Builder
	b.Grow(len(source))
	rest := source
	previous := ""
	for tok := next(); tok != chroma.EOF; tok = next() {
		// A lexer can add a final newline or normalize whitespace. Never
		// change the source that the reader copies.
		value := tok.Value
		if len(value) > len(rest) {
			value = value[:len(rest)]
		}
		if !strings.HasPrefix(rest, value) {
			return html.EscapeString(source)
		}
		rest = rest[len(value):]
		name := class(tok.Type, value, previous, rest)
		if strings.TrimSpace(value) != "" {
			previous = value
		}
		if language == "markdown" {
			switch tok.Type {
			case chroma.NameAttribute:
				name = ""
			case chroma.NameTag:
				name = "keyword"
			}
		}
		if state == "headers" && (tok.Type == chroma.Name || tok.Type == chroma.Literal) {
			name = "string"
		}
		if name == "" {
			b.WriteString(html.EscapeString(value))
			continue
		}
		// Close spans on each line so marks never cross tokens.
		for {
			line, tail, more := strings.Cut(value, "\n")
			if line != "" {
				b.WriteString(`<span class="shiki-token-`)
				b.WriteString(name)
				b.WriteString(`">`)
				b.WriteString(html.EscapeString(line))
				b.WriteString("</span>")
			}
			if !more {
				break
			}
			b.WriteByte('\n')
			value = tail
		}
	}
	if rest != "" {
		return html.EscapeString(source)
	}
	return b.String()
}

// Block implements markdown.Hooks.Code. Unknown languages use plain text.
func Block(block markdown.CodeBlock) (string, error) {
	code, _ := HTML(block.Language, block.Text)
	var b strings.Builder
	b.WriteString(`<div class="docs-code">`)
	if block.Title != "" {
		b.WriteString(`<div class="docs-code-title">` + html.EscapeString(block.Title) + "</div>")
	}
	b.WriteString(`<button type="button" data-copy="" data-variant="secondary" data-size="small" class="nd-button docs-js nd">Copy</button><pre tabindex="0"><code>`)
	if block.Numbers <= 0 && len(block.Marked) == 0 {
		b.WriteString(code)
	} else {
		marks := map[int]bool{}
		for _, n := range block.Marked {
			marks[n] = true
		}
		// A final newline ends the last line. It does not add a number.
		for n := 1; code != ""; n++ {
			line, tail, more := strings.Cut(code, "\n")
			code = tail
			if marks[n] {
				b.WriteString("<mark>")
			}
			if block.Numbers > 0 {
				b.WriteString(`<span data-line="` + strconv.FormatUint(uint64(block.Numbers)+uint64(n-1), 10) + `">`)
			}
			b.WriteString(line)
			if block.Numbers > 0 {
				b.WriteString("</span>")
			}
			// The end of the line is in the mark, so the mark can be a block.
			if more {
				b.WriteByte('\n')
			}
			if marks[n] {
				b.WriteString("</mark>")
			}
		}
	}
	b.WriteString("</code></pre></div>")
	return b.String(), nil
}
