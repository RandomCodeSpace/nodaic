package markdown

import (
	"bytes"
	"sort"
	"strings"
)

func set(names string) map[string]bool {
	m := map[string]bool{}
	for _, name := range strings.Fields(names) {
		m[name] = true
	}
	return m
}

var (
	// blockTags are the elements that start raw HTML in Python-Markdown.
	blockTags = set(`address article aside blockquote details div dl fieldset figcaption figure footer form h1 h2 h3 h4
		h5 h6 header hgroup hr main menu nav ol p pre section table ul canvas colgroup dd body dt group html iframe li
		legend math map noscript output object option progress script style summary tbody td textarea tfoot th thead tr
		video center`)
	// spanTags take only text with `markdown="1"`, and closedTags take no Markdown.
	spanTags   = set("address dd dt h1 h2 h3 h4 h5 h6 legend li p summary td th")
	closedTags = set("canvas math option pre script style textarea hr")
	voidTags   = set("area br col embed hr img input link meta param source track wbr")
	// textTags have text until their end tag, without elements in it.
	textTags = set("script style textarea title")
)

// tag is a tag in raw HTML.
type tag struct {
	name       string
	start, end int
	// attrs is where the attributes start.
	attrs         int
	close, single bool
}

// scanTag reads the tag at i. A strict tag is in a line of text, where `<` can be only a sign.
func scanTag(b []byte, i int, strict bool) (tag, bool) {
	t := tag{start: i}
	i++
	if i < len(b) && b[i] == '/' {
		t.close = true
		i++
	}
	start := i
	for i < len(b) && !isSpace(b[i]) && b[i] != '>' && b[i] != '/' {
		if b[i] == '<' || b[i] == '`' || b[i] == '"' || b[i] == '\'' || b[i] == '@' || b[i] == '=' {
			return t, false
		}
		i++
	}
	if i == start || !isLetter(b[start]) {
		return t, false
	}
	t.name = strings.ToLower(string(b[start:i]))
	t.attrs = i
	for i < len(b) {
		switch c := b[i]; {
		case c == '>':
			t.single = b[i-1] == '/' && !t.close
			t.end = i + 1
			return t, true
		case c == '<', strict && c == '`':
			return t, false
		case c == '=':
			i++
			for i < len(b) && isSpace(b[i]) {
				i++
			}
			if i < len(b) && (b[i] == '"' || b[i] == '\'') {
				close := bytes.IndexByte(b[i+1:], b[i])
				if close < 0 {
					return t, false
				}
				i += close + 2
				continue
			}
			for i < len(b) && !isSpace(b[i]) && b[i] != '>' {
				if b[i] == '<' || strict && (b[i] == '"' || b[i] == '\'' || b[i] == '`') {
					return t, false
				}
				i++
			}
		case strict && (c == '"' || c == '\''):
			return t, false
		default:
			i++
		}
	}
	return t, false
}

// readAttributes reads the attributes of a tag. The names have small letters.
func readAttributes(b []byte) *attributes {
	a := &attributes{raw: true}
	i := 0
	for i < len(b) {
		if isSpace(b[i]) || b[i] == '/' || b[i] == '>' || b[i] == '=' {
			i++
			continue
		}
		start := i
		for i < len(b) && !isSpace(b[i]) && b[i] != '=' && b[i] != '>' && b[i] != '/' {
			i++
		}
		name := strings.ToLower(string(b[start:i]))
		for i < len(b) && isSpace(b[i]) {
			i++
		}
		if i >= len(b) || b[i] != '=' {
			a.set(name, "")
			continue
		}
		i++
		for i < len(b) && isSpace(b[i]) {
			i++
		}
		value := ""
		if i < len(b) && (b[i] == '"' || b[i] == '\'') {
			end := bytes.IndexByte(b[i+1:], b[i])
			if end < 0 {
				break
			}
			value = string(b[i+1 : i+1+end])
			i += end + 2
		} else {
			start = i
			for i < len(b) && !isSpace(b[i]) && b[i] != '>' {
				i++
			}
			value = string(b[start:i])
		}
		a.set(name, decode(value))
	}
	return a
}

func (a *attributes) get(name string) (string, bool) {
	for _, p := range a.pairs {
		if p.name == name {
			return p.value, true
		}
	}
	return "", false
}

func isSpace(c byte) bool { return c == ' ' || c >= '\t' && c <= '\r' }

func isLetter(c byte) bool { return c|32 >= 'a' && c|32 <= 'z' }

func isWord(c byte) bool { return isLetter(c) || c >= '0' && c <= '9' || c == '_' }

// rawReader finds raw HTML that starts at the start of a line.
type rawReader struct {
	*page
	lines []line
	// parts are the places in lines with a fence.
	parts  []int
	result []line
	// noComment is true if no comment ends after this place.
	noComment bool
	depth     int
}

func (p *page) rawBlocks(lines []line) []line {
	if bytes.IndexByte(p.src, '<') < 0 {
		return lines
	}
	r := &rawReader{page: p, lines: lines, result: make([]line, 0, len(lines)+16)}
	for i, l := range lines {
		if l.part != nil {
			r.parts = append(r.parts, i)
		}
	}
	for i := 0; i < len(lines); i++ {
		l := lines[i]
		if l.part != nil || l.blank() {
			r.result = append(r.result, l)
			continue
		}
		at := l.start
		for at < l.end && at < l.start+4 && p.src[at] == ' ' {
			at++
		}
		if at < l.end && at < l.start+4 && p.src[at] == '<' {
			if made, end := r.block(at); made != nil {
				r.put(made, at)
				i = r.tail(end)
				continue
			}
		}
		// A comment in a line can have more lines, and no block starts in it.
		if end := r.openComment(l); end > l.end {
			for ; i < len(lines) && lines[i].start < end; i++ {
				r.result = append(r.result, lines[i])
			}
			i--
			continue
		}
		r.result = append(r.result, l)
	}
	return r.result
}

func (r *rawReader) openComment(l line) int {
	text := r.src[l.start:l.end]
	i := bytes.LastIndex(text, []byte("<!--"))
	if i < 0 || bytes.IndexByte(text[:i], '`') >= 0 || bytes.Contains(text[i:], []byte("-->")) {
		return 0
	}
	return r.comment(l.start + i)
}

// comment gives the end of the comment at a place, or 0.
func (r *rawReader) comment(at int) int {
	if r.noComment {
		return 0
	}
	if i := bytes.Index(r.src[at+4:], []byte("-->")); i >= 0 {
		return at + 4 + i + 3
	}
	r.noComment = true
	return 0
}

func (r *rawReader) put(made *part, at int) {
	empty := line{start: at, end: at}
	r.result = append(r.result, empty, line{start: at, end: at + 1, part: made}, empty)
}

// lineAt gives the number of the line with a place.
func (r *rawReader) lineAt(at int) int {
	return max(sort.Search(len(r.lines), func(i int) bool { return r.lines[i].start > at })-1, 0)
}

// tail works on the text after a block in the same line. It gives the number of the last line that is done.
func (r *rawReader) tail(at int) int {
	for {
		i := r.lineAt(at)
		l := r.lines[i]
		if l.part != nil || at >= l.end || len(bytes.TrimSpace(r.src[at:l.end])) == 0 {
			if l.start >= at && i > 0 {
				return i - 1
			}
			return i
		}
		made, start, end := r.next(at, l.end)
		if made == nil {
			r.result = append(r.result, line{start: at, end: l.end})
			return i
		}
		if len(bytes.TrimSpace(r.src[at:start])) > 0 {
			r.result = append(r.result, line{start: at, end: start})
		}
		r.put(made, start)
		at = end
	}
}

// next finds a block between two places of a line.
func (r *rawReader) next(at, end int) (*part, int, int) {
	for at < end {
		i := bytes.IndexByte(r.src[at:end], '<')
		if i < 0 {
			break
		}
		at += i
		if made, stop := r.block(at); made != nil {
			return made, at, stop
		}
		at++
	}
	return nil, 0, 0
}

// block reads a block of raw HTML. It gives nil if there is none at this place.
func (r *rawReader) block(at int) (*part, int) {
	rest := r.src[at:]
	switch {
	case bytes.HasPrefix(rest, []byte("<!--")):
		if end := r.comment(at); end > 0 {
			return &part{kind: rawPart}, end
		}
		return nil, 0
	case bytes.HasPrefix(rest, []byte("<!")), bytes.HasPrefix(rest, []byte("<?")):
		if end := bytes.IndexByte(rest[:min(len(rest), 1<<12)], '>'); end > 0 {
			return &part{kind: rawPart}, at + end + 1
		}
		return nil, 0
	}
	t, ok := scanTag(r.src, at, false)
	if !ok || t.close || !blockTags[t.name] {
		return nil, 0
	}
	if t.single || t.name == "hr" {
		return &part{kind: rawPart, pieces: []piece{{start: at, end: t.end}}}, t.end
	}
	if mode := r.mode(t, 0); mode != 0 {
		made, end, _ := r.element(t, mode, nil)
		return made, end
	}
	made, end := r.raw(t, nil)
	return made, end
}

const (
	blockMode byte = 'b'
	spanMode  byte = 's'
)

// mode reads the attribute `markdown`. 0 means that there is no Markdown in the element.
func (r *rawReader) mode(t tag, parent byte) byte {
	if !r.mdInHTML || closedTags[t.name] || !blockTags[t.name] || r.depth >= maxDepth ||
		!bytes.Contains(bytes.ToLower(r.src[t.attrs:t.end]), []byte("markdown")) {
		return 0
	}
	value, ok := readAttributes(r.src[t.attrs:t.end]).get("markdown")
	switch {
	case !ok || value == "0":
		return 0
	case parent == spanMode, value == "span":
		return spanMode
	case value == "block":
		return blockMode
	case value == "1" || value == "" || value == "markdown":
		if spanTags[t.name] {
			return spanMode
		}
		return blockMode
	}
	return 0
}

// nextPart gives the first line with a fence at or after a place.
func (r *rawReader) nextPart(at int) (line, int, bool) {
	i := sort.Search(len(r.parts), func(i int) bool { return r.lines[r.parts[i]].start >= at })
	if i == len(r.parts) {
		return line{}, len(r.src), false
	}
	l := r.lines[r.parts[i]]
	return l, l.start, true
}

// afterPart is the place after a fence.
func (r *rawReader) afterPart(l line) int { return r.page.lines[l.part.last].end }

// raw reads until the end tag of the element. An end tag of a parent ends it too.
func (r *rawReader) raw(t tag, parents []string) (*part, int) {
	made := &part{kind: rawPart}
	stack := []string{t.name}
	begin, at := t.start, t.end
	fence, limit, more := r.nextPart(at)
	finish := func(end int) (*part, int) {
		made.pieces = append(made.pieces, piece{start: begin, end: end})
		return made, end
	}
	if textTags[t.name] {
		return finish(r.afterText(t.name, at))
	}
	for {
		i := bytes.IndexByte(r.src[at:limit], '<')
		if i < 0 {
			if !more {
				return finish(len(r.src))
			}
			made.pieces = append(made.pieces, piece{start: begin, end: limit}, piece{part: fence.part})
			begin = r.afterPart(fence)
			at = begin
			fence, limit, more = r.nextPart(at)
			continue
		}
		at += i
		if bytes.HasPrefix(r.src[at:], []byte("<!--")) {
			if end := r.comment(at); end > 0 {
				at = end
				if at > limit {
					fence, limit, more = r.nextPart(at)
				}
				continue
			}
		}
		n, ok := scanTag(r.src[:limit], at, false)
		switch {
		case !ok:
			at++
		case !n.close:
			at = n.end
			if textTags[n.name] {
				at = r.afterText(n.name, at)
				if at > limit {
					fence, limit, more = r.nextPart(at)
				}
			} else if !n.single && !voidTags[n.name] {
				if len(stack) > 1<<12 {
					stack = stack[:1]
				}
				stack = append(stack, n.name)
			}
		default:
			if k := lastIndex(stack, n.name); k >= 0 {
				if stack = stack[:k]; k == 0 {
					return finish(n.end)
				}
			} else if lastIndex(parents, n.name) >= 0 {
				return finish(at)
			}
			at = n.end
		}
	}
}

// afterText gives the place after the end tag of an element that has only text.
func (r *rawReader) afterText(name string, at int) int {
	end := []byte("</" + name)
	for i := at; ; i++ {
		next := bytes.IndexByte(r.src[i:], '<')
		if next < 0 {
			return len(r.src)
		}
		i += next
		if i+len(end) <= len(r.src) && bytes.EqualFold(r.src[i:i+len(end)], end) {
			if close := bytes.IndexByte(r.src[i:], '>'); close >= 0 {
				return i + close + 1
			}
			return len(r.src)
		}
	}
}

func lastIndex(names []string, name string) int {
	for i := len(names) - 1; i >= 0; i-- {
		if names[i] == name {
			return i
		}
	}
	return -1
}

// element reads an element with Markdown in it. The last result is the name of a parent, if its end tag ends the
// element.
func (r *rawReader) element(t tag, mode byte, parents []string) (made *part, end int, closed string) {
	r.depth++
	defer func() { r.depth-- }()
	made = &part{kind: elementPart, tag: t.name, mode: mode, attrs: readAttributes(r.src[t.attrs:t.end])}
	path := append(parents[:len(parents):len(parents)], t.name)
	begin, at := t.end, t.end
	// first is true until there is a text: then a tag can also start a block inside of the line.
	first := true
	fence, limit, more := r.nextPart(at)
	flush := func(end int) { made.lines = append(made.lines, r.cut(begin, end)...) }
	for {
		i := bytes.IndexByte(r.src[at:limit], '<')
		if i < 0 {
			if !more {
				flush(len(r.src))
				return made, len(r.src), ""
			}
			at = r.afterPart(fence)
			first = false
			fence, limit, more = r.nextPart(at)
			continue
		}
		first = first && len(bytes.TrimSpace(r.src[at:at+i])) == 0 && i == 0
		at += i
		n, ok := scanTag(r.src[:limit], at, false)
		if ok && n.close {
			if lastIndex(path, n.name) >= 0 {
				flush(at)
				if n.name == t.name {
					return made, n.end, ""
				}
				return made, at, n.name
			}
			at = n.end
			continue
		}
		isBlock := ok && blockTags[n.name] || bytes.HasPrefix(r.src[at:], []byte("<!"))
		if !isBlock || !first && !r.lineStart(at) {
			at++
			first = false
			continue
		}
		var child *part
		var stop int
		up := ""
		if ok && !n.single && n.name != "hr" {
			if inner := r.mode(n, mode); inner != 0 {
				child, stop, up = r.element(n, inner, path)
			} else {
				child, stop = r.raw(n, path)
			}
		} else {
			child, stop = r.block(at)
		}
		if child == nil {
			at++
			continue
		}
		flush(at)
		empty := line{start: at, end: at}
		made.lines = append(made.lines, empty, line{start: at, end: at + 1, part: child}, empty)
		if up != "" && up != t.name {
			return made, stop, up
		}
		begin, at, first = stop, stop, true
		if at > limit {
			fence, limit, more = r.nextPart(at)
		}
	}
}

func (r *rawReader) lineStart(at int) bool {
	i := at
	for i > 0 && at-i < 4 && r.src[i-1] == ' ' {
		i--
	}
	return at-i < 4 && (i == 0 || r.src[i-1] == '\n')
}

// cut gives the lines between two places.
func (r *rawReader) cut(start, end int) []line {
	if start >= end {
		return nil
	}
	var result []line
	for i := r.lineAt(start); i < len(r.lines) && r.lines[i].start < end; i++ {
		l := r.lines[i]
		if l.part == nil {
			l.start, l.end = max(l.start, start), min(l.end, end)
			if l.start >= l.end || len(bytes.TrimSpace(r.src[l.start:l.end])) == 0 {
				l.start = max(l.start, start)
				l.end = l.start
			}
		} else if l.start < start {
			continue
		}
		result = append(result, l)
	}
	return result
}
