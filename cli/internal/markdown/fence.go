package markdown

import (
	"bytes"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

// part is something that is found before the blocks: a fence, or raw HTML.
type part struct {
	kind partKind
	// first and last are the lines of a fence in the table of the page.
	first, last int
	// indent is what the lines of a fence lose at their start.
	indent int
	code   CodeBlock
	attrs  *attributes
	// pieces are raw HTML, and the fences in it.
	pieces []piece
	// tag, mode and lines are for an element with Markdown in it.
	tag   string
	mode  byte
	lines []line
	// text is for an element that takes its text without a change.
	text  string
	slash *slash
}

type partKind byte

const (
	fencePart partKind = iota
	rawPart
	elementPart
	slashPart
)

type piece struct {
	start, end int
	part       *part
}

var (
	fenceStart = regexp.MustCompile("^(~{3,}|`{3,})[ ]*(?:\\.?([\\w#.+-]+)(?: |$))?[ ]*(?:\\{([^\\n]*)\\}|((?:[a-zA-Z][a-zA-Z0-9_]*(?:=(?:\"[^\"]*\"|'[^']*'))?(?:[ ]+|$))+))?[ ]*$")
	fenceBrace = regexp.MustCompile("^(~{3,}|`{3,})[ ]*(?:\\.?([\\w#.+-]+)[ ]+)?\\{([^\\n]*)\\}[ ]*$")
	fenceKey   = regexp.MustCompile(`([a-zA-Z][a-zA-Z0-9_]*)(?:=(?:"([^"]*)"|'([^']*)'))?`)
)

// fences replaces each fence with one line that has a part.
func (p *page) fences() []line {
	if !bytes.Contains(p.src, []byte("```")) && !bytes.Contains(p.src, []byte("~~~")) {
		return p.lines
	}
	if !p.superfences {
		return p.plainFences()
	}
	result := make([]line, 0, len(p.lines))
	var open *part
	var mark []byte
	quotes, empty, start := 0, 0, 0
	for i, l := range p.lines {
		text := p.src[l.start:l.end]
		if open == nil {
			result = append(result, l)
			indent := prefix(text, len(text))
			if open, mark = p.openFence(text[indent:]); open != nil {
				open.first, open.indent = i, indent
				quotes, empty, start = bytes.Count(text[:indent], []byte(">")), 0, len(result)-1
			} else if wrong := text[indent:]; bytes.HasPrefix(wrong, ticks) && !bytes.HasSuffix(wrong, ticks[:1]) {
				p.issue(p.lineOf(l.start), "This line does not start a code block. Write ```yaml title=\"a.yml\", or ``` { .yaml .annotate }.")
			}
			continue
		}
		result = append(result, l)
		indent := prefix(text, open.indent)
		content := text[indent:]
		level := bytes.Count(text[:indent], []byte(">"))
		closes := bytes.HasPrefix(content, mark) && len(bytes.TrimRight(content[len(mark):], " ")) == 0
		blank := len(content) == 0
		switch {
		case quotes == 0 && level > 0, level > quotes,
			quotes == 0 && !blank && indent != open.indent,
			quotes > 0 && !blank && (indent < open.indent || empty > 0 && level < quotes):
			open = nil
		case blank:
			empty++
		case closes:
			open.last = i
			open.code.Text = strings.Trim(p.fenceText(open), "\n")
			finishFence(open)
			begin := p.lines[open.first].start
			result = append(result[:start], line{start: begin, end: begin + open.indent + 3, part: open})
			open = nil
		default:
			empty = 0
		}
	}
	return result
}

// plainFences is for a site without superfences: no indent, and few options.
func (p *page) plainFences() []line {
	result := make([]line, 0, len(p.lines))
	for i := 0; i < len(p.lines); i++ {
		l := p.lines[i]
		if text := p.src[l.start:l.end]; len(text) > 2 && (text[0] == '`' || text[0] == '~') {
			open, mark := p.openFence(text)
			if open != nil && (open.code.Title != "" || open.code.Numbers > 0) && open.attrs == nil {
				open = nil
			}
			for j := i + 1; open != nil && j < len(p.lines); j++ {
				if !bytes.Equal(bytes.TrimRight(p.src[p.lines[j].start:p.lines[j].end], " "), mark) {
					continue
				}
				open.first, open.last = i, j
				open.code.Text = p.fenceText(open)
				finishFence(open)
				empty := line{start: l.start, end: l.start}
				result = append(result, empty, line{start: l.start, end: l.start + 3, part: open}, empty)
				i = j
				break
			}
			if open != nil && open.last > 0 {
				continue
			}
		}
		result = append(result, l)
	}
	return result
}

var ticks = []byte("```")

// prefix gives the length of the spaces and quote marks at the start, up to a limit.
func prefix(text []byte, limit int) int {
	i := 0
	for i < len(text) && i < limit && (text[i] == ' ' || text[i] == '>') {
		i++
	}
	return i
}

func (p *page) fenceText(f *part) string {
	var b strings.Builder
	for i, l := range p.lines[f.first+1 : f.last] {
		if i > 0 {
			b.WriteByte('\n')
		}
		if text := p.src[l.start:l.end]; len(text) > f.indent {
			b.Write(text[f.indent:])
		}
	}
	return b.String()
}

func (p *page) openFence(text []byte) (*part, []byte) {
	if len(text) < 3 || text[0] != '`' && text[0] != '~' || text[1] != text[0] || text[2] != text[0] {
		return nil, nil
	}
	f := &part{kind: fencePart}
	m := fenceBrace.FindSubmatch(text)
	if m != nil {
		list := append(slices.Clone(m[3]), '}')
		a, stop := scanAttributes(list)
		if stop < len(m[3]) {
			return nil, nil
		}
		f.code.Language = string(m[2])
		if f.code.Language == "" && len(a.classes) > 0 {
			f.code.Language, a.classes = a.classes[0], a.classes[1:]
		}
		rest := a.pairs[:0]
		for _, o := range a.pairs {
			if !f.option(o.name, o.value) {
				rest = append(rest, o)
			}
		}
		a.pairs = rest
		f.attrs = a
		return f, m[1]
	}
	if m = fenceStart.FindSubmatch(text); m == nil {
		return nil, nil
	}
	f.code.Language = string(m[2])
	for _, o := range fenceKey.FindAllSubmatch(m[4], -1) {
		value := string(o[2]) + string(o[3])
		if !f.option(string(o[1]), value) {
			return nil, nil
		}
	}
	return f, m[1]
}

func (f *part) option(name, value string) bool {
	switch name {
	case "title":
		f.code.Title = strings.TrimSpace(value)
	case "linenums":
		number, _, _ := strings.Cut(strings.TrimSpace(value), " ")
		n, err := strconv.Atoi(number)
		if err != nil {
			return false
		}
		if n <= 0 {
			n = -1
		}
		f.code.Numbers = min(n, 999_999_999)
	case "hl_lines":
		for _, entry := range strings.Fields(value) {
			first, last, isRange := strings.Cut(entry, "-")
			from, err := strconv.Atoi(first)
			to := from
			if isRange && err == nil {
				to, err = strconv.Atoi(last)
			}
			if err != nil {
				return false
			}
			// finishFence makes the lines of a range when it knows how many lines there are.
			f.code.Marked = append(f.code.Marked, from, to)
		}
	case "title_mode", "use_pygments":
	default:
		return false
	}
	return true
}

func finishFence(f *part) {
	count := strings.Count(f.code.Text, "\n") + 1
	change := make([]int, count+2)
	for i := 0; i+1 < len(f.code.Marked); i += 2 {
		from, to := max(f.code.Marked[i], 1), min(f.code.Marked[i+1], count)
		if from <= to {
			change[from]++
			change[to+1]--
		}
	}
	f.code.Marked = nil
	depth := 0
	for n := 1; n <= count; n++ {
		if depth += change[n]; depth > 0 {
			f.code.Marked = append(f.code.Marked, n)
		}
	}
}
