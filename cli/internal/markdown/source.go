package markdown

import (
	"bytes"
	"errors"
	"fmt"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/goccy/go-yaml"
)

// line is a part of a line in the source, without its end and without the indent of its parents. Only spaces are in
// the indent, because load replaces the tabs.
type line struct {
	start, end int
	marks      marks
	part       *part
}

func (l line) blank() bool { return l.start >= l.end }

var frontMatter = regexp.MustCompile(`(?s)^---[ \t]*\n(.*?\n)?(?:\.{3}|---)[ \t]*(?:\n|$)`)
var plainMatter = regexp.MustCompile(`^ {0,3}([A-Za-z0-9_-]+):\s*(.*)`)

// load makes the source ready: front matter, snippets, tabs and the table of lines.
func (p *page) load(source []byte) bool {
	if len(source) > maxFile {
		p.issue(1, "Limit the Markdown file to %d KiB. Split it into smaller pages.", maxFile>>10)
		return false
	}
	source = bytes.TrimPrefix(source, []byte("\ufeff"))
	if !utf8.Valid(source) {
		source = bytes.ToValidUTF8(source, []byte("\ufffd"))
		p.issue(1, "Save the file as UTF-8.")
	}
	if bytes.IndexByte(source, '\r') >= 0 {
		source = bytes.ReplaceAll(source, []byte("\r\n"), []byte("\n"))
		source = bytes.ReplaceAll(source, []byte("\r"), []byte("\n"))
	}
	source = p.metadata(source)
	if p.snippets && (len(p.appendFiles) > 0 || bytes.Contains(source, []byte("8<-"))) {
		source = p.expand(source)
	}
	if bytes.IndexByte(source, '\t') >= 0 {
		source = expandTabs(source)
	}
	p.src = source
	p.lines = make([]line, 0, bytes.Count(source, []byte("\n"))+1)
	for start := 0; start <= len(source); {
		end := len(source)
		if i := bytes.IndexByte(source[start:], '\n'); i >= 0 {
			end = start + i
		}
		if end-start > maxLine {
			p.issue(p.lineOf(start), "Shorten the line to %d KiB.", maxLine>>10)
			return false
		}
		l := line{start: start, end: end}
		if len(bytes.TrimSpace(source[start:end])) == 0 {
			l.end = start
		}
		p.lines = append(p.lines, l)
		start = end + 1
	}
	return true
}

// lineOf gives the line of the file for a place in the source.
func (p *page) lineOf(offset int) int {
	i := max(sort.Search(len(p.lines), func(i int) bool { return p.lines[i].start > offset })-1, 0)
	return p.number(i)
}

func (p *page) number(i int) int {
	if p.numbers != nil {
		return p.numbers[min(i, len(p.numbers)-1)] + p.first
	}
	return i + 1 + p.first
}

func (p *page) metadata(source []byte) []byte {
	p.Meta = map[string]any{}
	cut := 0
	if m := frontMatter.FindSubmatchIndex(source); m != nil {
		cut = m[1]
		var data any
		if m[2] >= 0 {
			if err := yaml.Unmarshal(source[m[2]:m[3]], &data); err != nil {
				at, message := 1, err.Error()
				if fault := yaml.Error(nil); errors.As(err, &fault) && fault.GetToken() != nil {
					at, message = fault.GetToken().Position.Line, fault.GetMessage()
				}
				p.issue(at+1, "Correct the YAML of the front matter: %s.", message)
			}
		}
		if values, ok := data.(map[string]any); ok {
			p.Meta = values
		} else if data != nil {
			p.issue(2, "Use a YAML map for the front matter.")
		}
	} else {
		// MkDocs also takes lines such as `title: Text` at the start of the file.
		key := ""
		for cut < len(source) {
			text, _, _ := bytes.Cut(source[cut:], []byte("\n"))
			m := plainMatter.FindSubmatch(text)
			value := ""
			switch {
			case m != nil:
				key, value = strings.ToLower(string(m[1])), string(bytes.TrimSpace(m[2]))
			case key != "" && len(bytes.TrimSpace(text)) > 0 && (text[0] == '\t' || bytes.HasPrefix(text, []byte("    "))):
				value = string(bytes.TrimSpace(text))
			default:
				key = ""
			}
			if key == "" || cut > 1<<16 {
				break
			}
			if old, ok := p.Meta[key].(string); ok {
				value = old + " " + value
			}
			p.Meta[key] = value
			cut = min(cut+len(text)+1, len(source))
		}
	}
	p.first = bytes.Count(source[:cut], []byte("\n"))
	if title, ok := p.Meta["title"].(string); ok {
		p.Title = strings.TrimSpace(title)
	} else if title := p.Meta["title"]; title != nil {
		p.Title = fmt.Sprint(title)
	}
	return source[cut:]
}

func expandTabs(source []byte) []byte {
	result := make([]byte, 0, len(source)+len(source)/8)
	column := 0
	for i := 0; i < len(source); i++ {
		switch c := source[i]; {
		case c == '\t':
			for add := 4 - column%4; add > 0; add-- {
				result = append(result, ' ')
				column++
			}
		case c == '\n':
			result = append(result, c)
			column = 0
		default:
			result = append(result, c)
			if utf8.RuneStart(c) {
				column++
			}
		}
	}
	return result
}

var (
	snippetLine    = regexp.MustCompile(`^([ \t]*)(;*)-+8<-+(?:[ \t]+("(?:\\"|[^"])+"|'(?:\\'|[^'])+'))?$`)
	snippetSection = regexp.MustCompile(`(?i)^(.*?)(;*)(-+8<-+[ \t]+\[[ \t]*(start|end)[ \t]*:[ \t]*([a-z][-_0-9a-z]*)[ \t]*\].*)$`)
	snippetTarget  = regexp.MustCompile(`(?i)^(.*?)(?:((?::-?[0-9]*){1,2}(?:,-?[0-9]*(?::-?[0-9]*)?)*)|:([a-z][-_0-9a-z]*))?$`)
)

type expansion struct {
	*page
	result  []byte
	numbers []int
	open    []string
	files   int
	full    bool
}

func (p *page) expand(source []byte) []byte {
	e := &expansion{page: p}
	lines := strings.Split(string(source), "\n")
	e.include(lines, "", 0, false)
	for _, file := range p.appendFiles {
		e.add("", len(lines))
		e.file(file, "", len(lines))
	}
	p.numbers = e.numbers
	return bytes.TrimSuffix(e.result, []byte("\n"))
}

func (e *expansion) add(text string, number int) {
	if len(e.result)+len(text) > 4*maxFile {
		if !e.full {
			e.issue(number+e.first, "Include less text. The page is too large.")
		}
		e.full = true
		return
	}
	e.result = append(append(e.result, text...), '\n')
	e.numbers = append(e.numbers, number)
}

// include copies lines and puts the files of the snippets between them. With number 0, it counts the lines.
func (e *expansion) include(lines []string, indent string, number int, section bool) {
	block := false
	for i, text := range lines {
		at := number
		if at == 0 {
			at = i + 1
		}
		if e.full {
			return
		}
		marked := strings.Contains(text, "8<-")
		if marked {
			if m := snippetLine.FindStringSubmatch(text); m != nil {
				switch {
				case m[2] != "":
					e.add(indent+strings.Replace(text, ";", "", 1), at)
				case m[3] == "":
					block = !block
				case !block:
					e.file(strings.TrimSpace(m[3][1:len(m[3])-1]), indent+m[1], at)
				}
				continue
			}
		}
		if block {
			path := strings.TrimSpace(text)
			if path == "" {
				e.add("", at)
			} else {
				e.file(path, indent+text[:len(text)-len(strings.TrimLeft(text, " \t"))], at)
			}
			continue
		}
		if marked && !section {
			if m := snippetSection.FindStringSubmatch(text); m != nil {
				if m[2] == "" {
					continue
				}
				text = m[1] + m[2][1:] + m[3]
			}
		}
		if text != "" {
			text = indent + text
		}
		e.add(text, at)
	}
}

func (e *expansion) file(path, indent string, number int) {
	if strings.HasPrefix(path, ";") {
		return
	}
	m := snippetTarget.FindStringSubmatch(path)
	if m == nil || m[1] == "" {
		return
	}
	for _, open := range e.open {
		if open == m[1] {
			return
		}
	}
	if len(e.open) >= maxDepth {
		return
	}
	if e.files++; e.files > maxSnippets {
		if !e.full {
			e.issue(number+e.first, "Include fewer files. A page can have %d.", maxSnippets)
		}
		e.full = true
		return
	}
	content, err := "", errors.New("the site does not include files")
	if low := strings.ToLower(m[1]); strings.HasPrefix(low, "http://") || strings.HasPrefix(low, "https://") {
		err = errors.New("an address is not possible here, so save the file in the site")
	} else if e.hooks.Include != nil {
		content, err = e.hooks.Include(m[1])
	}
	if err != nil {
		e.issue(number+e.first, "Check the snippet %s: %s.", m[1], err)
		return
	}
	if content == "" {
		return
	}
	content = strings.ToValidUTF8(strings.NewReplacer("\r\n", "\n", "\r", "\n").Replace(content), "\ufffd")
	lines := strings.Split(content, "\n")
	if m[2] != "" {
		lines = selectLines(lines, m[2][1:])
	} else if m[3] != "" {
		var found bool
		if lines, found = selectSection(lines, m[3]); !found {
			e.issue(number+e.first, "Add the section %s to %s, or correct the name.", m[3], m[1])
		}
	}
	if e.dedentSnippets && m[2]+m[3] != "" {
		lines = dedent(lines)
	}
	e.open = append(e.open, m[1])
	e.include(lines, indent, number, m[3] != "")
	e.open = e.open[:len(e.open)-1]
}

// selectLines reads `2:5,8:9`. A negative number counts from the end.
func selectLines(lines []string, ranges string) []string {
	var result []string
	for _, part := range strings.Split(ranges, ",") {
		first, last, _ := strings.Cut(part, ":")
		from, to := 0, len(lines)
		if n, err := strconv.Atoi(first); err == nil {
			from = n - 1
			if n < 0 {
				from = len(lines) + n
			}
		}
		if n, err := strconv.Atoi(last); err == nil {
			to = n
			if n < 0 {
				to = len(lines) + 1 + n
			}
		}
		from, to = max(from, 0), min(to, len(lines))
		if from < to && len(result) < maxFile {
			result = append(result, lines[from:to]...)
		}
	}
	return result
}

func selectSection(lines []string, name string) (result []string, found bool) {
	for _, text := range lines {
		if strings.Contains(text, "8<-") {
			if m := snippetSection.FindStringSubmatch(text); m != nil {
				start := strings.EqualFold(m[4], "start")
				switch {
				case m[2] != "":
					text = m[1] + m[2][1:] + m[3]
				case m[5] == name && start:
					found = true
					continue
				case m[5] == name:
					return result, found
				default:
					continue
				}
			}
		}
		if found {
			result = append(result, text)
		}
	}
	return result, found
}

func dedent(lines []string) []string {
	common, first := "", true
	for _, text := range lines {
		rest := strings.TrimLeft(text, " \t")
		if rest == "" {
			continue
		}
		space := text[:len(text)-len(rest)]
		if first {
			common, first = space, false
		}
		for !strings.HasPrefix(space, common) {
			common = common[:len(common)-1]
		}
	}
	result := make([]string, len(lines))
	for i, text := range lines {
		result[i] = strings.TrimPrefix(text, common)
	}
	return result
}
