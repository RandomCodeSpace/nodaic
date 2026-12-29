package markdown

import (
	"bytes"
	"math"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/yuin/goldmark-emoji/definition"
	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/text"
)

// inlineParser reads what is in a line of text. goldmark calls it at each character that can be a mark, and pairs
// the marks for emphasis.
type inlineParser struct{ *config }

type spanKind byte

const (
	codeSpan spanKind = iota
	charSpan
	linkSpan
	imageSpan
	autoSpan
	elementSpan
	rawSpan
	noteSpan
	keysSpan
	mathSpan
	iconSpan
	commentSpan
	progressSpan
	// markSpan is the place where a link or a critic mark starts. It has no output.
	markSpan
)

var spanNode = ast.NewNodeKind("Span")

type span struct {
	ast.BaseInline
	kind  spanKind
	at    int
	text  []byte
	attrs *attributes
	// name is an element, the address of a link or the language of a code.
	name  string
	title string
	parts []string
}

func (s *span) Kind() ast.NodeKind { return spanNode }
func (s *span) Dump([]byte, int)   {}

// inlineState is for one block of text.
type inlineState struct {
	owner  ast.Node
	flat   []byte
	starts []int
	lines  *text.Segments
	codes  []codePlace
	closes map[int]int
	// open has the links and critic marks that wait for their end.
	open       []pending
	delimiters int
	failures   int
}

var progressBar = regexp.MustCompile(`^\[=+\s*(?:(100(?:\.0+)?|[1-9]?[0-9](?:\.\d+)?)%|(\d+(?:\.\d+)?)\s*/\s*(\d+(?:\.\d+)?))(?:\s+("[^"]*"|'[^']*'))?\s*\]`)

// share gives a part of a number in percent.
func share(part, all string) string {
	a, _ := strconv.ParseFloat(part, 64)
	b, _ := strconv.ParseFloat(all, 64)
	if b == 0 {
		return "0"
	}
	return strconv.FormatFloat(math.Round(min(a/b*100, 100)*100)/100, 'f', -1, 64)
}

type pending struct {
	mark, node *span
	close, end int
	// next is the element that starts at the end, for `{~~old~>new~~}`.
	next string
	last int
}

func (inlineParser) Trigger() []byte {
	return []byte("`\\[]!<*_~^=+-:{$ (\"',")
}

func (s *inlineState) reset(parent ast.Node, source []byte) {
	*s = inlineState{owner: parent, starts: s.starts[:0], lines: parent.Lines()}
	n := s.lines.Len()
	joined := true
	length := 0
	for i := range n {
		segment := s.lines.At(i)
		s.starts = append(s.starts, length)
		length += segment.Len()
		joined = joined && (i == 0 || s.lines.At(i-1).Stop == segment.Start)
	}
	if joined {
		s.flat = source[s.lines.At(0).Start:s.lines.At(n-1).Stop]
	} else {
		s.flat = make([]byte, 0, length)
		for i := range n {
			segment := s.lines.At(i)
			s.flat = append(s.flat, source[segment.Start:segment.Stop]...)
		}
	}
	s.codes = codeSpans(s.flat)
}

func (s *inlineState) at(reader text.Reader) int {
	l, position := reader.Position()
	return s.starts[l] + position.Start - s.lines.At(l).Start
}

func (s *inlineState) seek(reader text.Reader, at int) {
	l, found := slices.BinarySearch(s.starts, at)
	if !found {
		l--
	}
	segment := s.lines.At(l)
	reader.SetPosition(l, text.NewSegment(segment.Start+at-s.starts[l], segment.Stop))
}

// source gives the place in the page for a place in the text of the block.
func (s *inlineState) source(at int) int {
	l, found := slices.BinarySearch(s.starts, at)
	if !found {
		l--
	}
	return s.lines.At(l).Start + at - s.starts[l]
}

func (i inlineParser) Parse(parent ast.Node, reader text.Reader, context parser.Context) ast.Node {
	p := context.Get(pageKey).(*page)
	s := &p.inline
	if s.owner != parent {
		s.reset(parent, reader.Source())
	}
	at := s.at(reader)
	f := s.flat
	made := func(n *span, end int) ast.Node {
		n.at = s.source(at)
		n.SetPos(n.at)
		s.seek(reader, end)
		return n
	}
	literal := func(length int) ast.Node {
		_, position := reader.Position()
		reader.Advance(length)
		return ast.NewTextSegment(position.WithStop(position.Start + length))
	}
	if k := len(s.open); k > 0 && s.open[k-1].close == at {
		return p.closeSpan(parent, reader, context)
	}
	c := f[at]
	switch c {
	case '`':
		for len(s.codes) > 0 && s.codes[0].end <= at {
			s.codes = s.codes[1:]
		}
		if len(s.codes) > 0 && s.codes[0].open == at {
			code := s.codes[0]
			n := &span{kind: codeSpan, text: bytes.TrimSpace(f[code.start:code.stop])}
			if i.inlineCode {
				n.name = i.plainLanguage
				i.shebang(n)
			}
			return made(n, code.end)
		}
		return nil
	case '\\':
		if at+1 == len(f) {
			return literal(1)
		}
		if i.math && f[at+1] == '(' {
			if end := s.find(at+2, `\)`); end > at+2 && end < s.nextCode(at) {
				return made(&span{kind: mathSpan, text: f[at+2 : end]}, end+2)
			}
		}
		if next := f[at+1]; next < 128 && i.escapes[next] {
			return made(&span{kind: charSpan, text: f[at+1 : at+2]}, at+2)
		}
		return literal(1)
	case '[':
		if i.footnotes && at+1 < len(f) && f[at+1] == '^' {
			if end := bytes.IndexByte(f[at:min(len(f), at+512)], ']'); end > 0 && p.notes[string(f[at+2:at+end])] != nil {
				return made(&span{kind: noteSpan, name: string(f[at+2 : at+end])}, at+end+1)
			}
		}
		if i.progress && at+1 < len(f) && f[at+1] == '=' {
			if m := progressBar.FindSubmatch(f[at:min(len(f), at+1024)]); m != nil {
				n := &span{kind: progressSpan, name: string(m[1]), title: strings.Trim(string(m[4]), `"'`)}
				if m[1] == nil {
					n.name = share(string(m[2]), string(m[3]))
				}
				return made(n, at+len(m[0]))
			}
		}
		if s.inLink() {
			return nil
		}
		destination, title, close, end, ok := p.link(at)
		if !ok {
			return nil
		}
		link := &span{kind: linkSpan, at: s.source(at), name: destination, title: title}
		mark := &span{kind: markSpan}
		s.open = append(s.open, pending{mark: mark, node: link, close: close, end: end})
		return made(mark, at+1)
	case '!':
		if at+1 < len(f) && f[at+1] == '[' {
			if destination, title, close, end, ok := p.link(at + 1); ok {
				return made(&span{kind: imageSpan, text: unescape(f[at+2:close], &i.escapes), name: destination, title: title}, end)
			}
		}
		return nil
	case '<':
		return i.angle(s, at, made)
	case '$':
		if i.math {
			if end := i.dollar(s, at); end > 0 {
				return made(&span{kind: mathSpan, text: f[at+1 : end]}, end+1)
			}
		}
		return nil
	case ':':
		if i.emoji {
			if n, end := p.icon(at); n != nil {
				return made(n, end)
			}
		}
	case '{':
		if i.critic {
			if n := p.critics(at, made); n != nil {
				return n
			}
		}
		return nil
	case '+':
		if i.keys {
			if parts, end := i.readKeys(f, at); end > 0 {
				return made(&span{kind: keysSpan, parts: parts}, end)
			}
		}
		return nil
	case '*', '_', '~', '^', '=':
		rule := i.delimiters[c]
		if rule == nil {
			return nil
		}
		length := 1
		for at+length < len(f) && f[at+length] == c {
			length++
		}
		opens, closes := rule.sides(f, at, length)
		if s.delimiters++; !opens && !closes || length == 1 && rule.one == "" || s.delimiters > maxDelimiters {
			if i.magiclink && length == 1 {
				if n := i.address(s, parent, reader, at); n != nil {
					return n
				}
			}
			return literal(length)
		}
		_, position := reader.Position()
		var processor parser.DelimiterProcessor = rule
		if rule.noSpace {
			processor = spaceRule{rule, reader.Source()}
		}
		d := parser.NewDelimiter(opens, closes, length, c, processor)
		d.Segment = position.WithStop(position.Start + length)
		reader.Advance(length)
		context.PushDelimiter(d)
		return d
	}
	if i.magiclink {
		return i.address(s, parent, reader, at)
	}
	return nil
}

func (s *inlineState) inLink() bool {
	for _, o := range s.open {
		if o.node.kind == linkSpan {
			return true
		}
	}
	return false
}

// find looks for a text that ends a mark. After many failures in a block it stops.
func (s *inlineState) find(from int, text string) int {
	if s.failures > maxFailures || from > len(s.flat) {
		return -1
	}
	i := bytes.Index(s.flat[from:], []byte(text))
	if i < 0 {
		s.failures++
		return -1
	}
	return from + i
}

// closeSpan moves the nodes after the mark into the link or the element that ends here.
func (p *page) closeSpan(parent ast.Node, reader text.Reader, context parser.Context) ast.Node {
	s := &p.inline
	o := s.open[len(s.open)-1]
	s.open = s.open[:len(s.open)-1]
	pairAfter(o.mark, context)
	for n := o.mark.NextSibling(); n != nil; {
		next := n.NextSibling()
		o.node.AppendChild(o.node, n)
		n = next
	}
	parent.RemoveChild(parent, o.mark)
	o.node.SetPos(o.node.at)
	s.seek(reader, o.end)
	if o.next == "" {
		return o.node
	}
	parent.AppendChild(parent, o.node)
	mark := &span{kind: markSpan}
	mark.SetPos(o.node.at)
	s.open = append(s.open, pending{mark: mark, close: o.last, end: o.last + 3,
		node: &span{kind: elementSpan, at: o.node.at, name: o.next}})
	return mark
}

// pairAfter pairs the marks in a link. goldmark pairs them too, but also with marks before the link.
func pairAfter(mark ast.Node, context parser.Context) {
	var all, open []*parser.Delimiter
	for n := mark.NextSibling(); n != nil; n = n.NextSibling() {
		if d, ok := n.(*parser.Delimiter); ok {
			all = append(all, d)
		}
	}
	for _, closer := range all {
		for closer.CanClose && closer.Length > 0 {
			k := len(open) - 1
			for k >= 0 && (!open[k].Processor.CanOpenCloser(open[k], closer) || open[k].CalcComsumption(closer) == 0) {
				k--
			}
			if k < 0 {
				break
			}
			opener := open[k]
			count := opener.CalcComsumption(closer)
			opener.ConsumeCharacters(count)
			closer.ConsumeCharacters(count)
			node := opener.Processor.OnMatch(count)
			for n := opener.NextSibling(); n != nil && n != ast.Node(closer); {
				next := n.NextSibling()
				node.AppendChild(node, n)
				n = next
			}
			opener.Parent().InsertAfter(opener.Parent(), opener, node)
			if open = open[:k+1]; opener.Length == 0 {
				open = open[:k]
			}
		}
		if closer.CanOpen && closer.Length > 0 {
			open = append(open, closer)
		}
	}
	for _, d := range all {
		context.RemoveDelimiter(d)
	}
}

func (i inlineParser) shebang(n *span) {
	rest, ok := bytes.CutPrefix(n.text, []byte("#!"))
	if !ok {
		if rest, ok = bytes.CutPrefix(n.text, []byte(":::")); !ok {
			return
		}
	}
	end := 0
	for end < len(rest) && (isWord(rest[end]) || strings.IndexByte("#.+-", rest[end]) >= 0) {
		end++
	}
	if end > 0 && end < len(rest) && rest[end] == ' ' {
		n.name, n.text = string(rest[:end]), bytes.TrimSpace(rest[end:])
	}
}

type codePlace struct{ open, start, stop, end int }

// codeSpans finds the code in a text. An opening of many characters can also use only its last ones.
func codeSpans(f []byte) []codePlace {
	first := bytes.IndexByte(f, '`')
	if first < 0 {
		return nil
	}
	type run struct{ at, length int }
	var runs []run
	for i := first; i < len(f); {
		if f[i] != '`' {
			next := bytes.IndexByte(f[i:], '`')
			if next < 0 {
				break
			}
			i += next
		}
		start := i
		for i < len(f) && f[i] == '`' {
			i++
		}
		runs = append(runs, run{start, i - start})
	}
	var later map[int][]int
	var result []codePlace
	for k := 0; k < len(runs)-1; k++ {
		at, length := runs[k].at, runs[k].length
		slashes := 0
		for i := at - 1; i >= 0 && f[i] == '\\'; i-- {
			slashes++
		}
		if slashes%2 == 1 {
			at++
			length--
		}
		if length == 0 {
			continue
		}
		match := -1
		if runs[k+1].length == length {
			match = k + 1
		} else {
			if later == nil {
				later = map[int][]int{}
				for n := len(runs) - 1; n > k; n-- {
					later[runs[n].length] = append(later[runs[n].length], n)
				}
			}
			for size := length; size > 0 && match < 0; size-- {
				list := later[size]
				for len(list) > 0 && list[len(list)-1] <= k {
					list = list[:len(list)-1]
				}
				if len(list) > 0 {
					match = list[len(list)-1]
					at += length - size
					length = size
				}
				if list != nil {
					later[size] = list
				}
			}
		}
		if match >= 0 {
			stop := runs[match].at
			result = append(result, codePlace{at, at + length, stop, stop + length})
			k = match
		}
	}
	return result
}

// brackets finds the `]` for each `[`. Code and characters with a backslash do not count.
func (s *inlineState) brackets() {
	s.closes = map[int]int{}
	var open []int
	codes := codeSpans(s.flat)
	for i := 0; i < len(s.flat); i++ {
		for len(codes) > 0 && codes[0].end <= i {
			codes = codes[1:]
		}
		if len(codes) > 0 && codes[0].open == i {
			i = codes[0].end - 1
			continue
		}
		switch s.flat[i] {
		case '\\':
			i++
		case '[':
			open = append(open, i)
		case ']':
			if len(open) > 0 {
				s.closes[open[len(open)-1]] = i
				open = open[:len(open)-1]
			}
		}
	}
}

// link reads `[text](address "title")`, `[text][name]` and `[name]`.
func (p *page) link(at int) (destination, title string, close, end int, ok bool) {
	s := &p.inline
	if s.closes == nil {
		s.brackets()
	}
	close, ok = s.closes[at]
	if !ok {
		return
	}
	ok = false
	f := s.flat
	after := close + 1
	if len(p.refs) > 0 {
		next := after
		if next < len(f) && isSpace(f[next]) {
			next++
		}
		if next < len(f) && f[next] == '[' {
			if stop := bytes.IndexByte(f[next:min(len(f), next+1024)], ']'); stop > 0 {
				name := f[next+1 : next+stop]
				if len(name) == 0 {
					name = f[at+1 : close]
				}
				if r, known := p.refs[labelName(string(name))]; known {
					return r.destination, r.title, close, next + stop + 1, true
				}
			}
		}
	}
	if after < len(f) && f[after] == '(' {
		if destination, title, end, ok = p.address(after + 1); ok {
			return
		}
	}
	if len(p.refs) > 0 && close-at < 1024 {
		if r, known := p.refs[labelName(string(f[at+1:close]))]; known {
			return r.destination, r.title, close, after, true
		}
	}
	return
}

// address reads an address and a title until the `)` that ends them. An address can have spaces.
func (p *page) address(at int) (destination, title string, end int, ok bool) {
	s := &p.inline
	f := s.flat
	if s.failures > maxFailures {
		return
	}
	for at < len(f) && isSpace(f[at]) {
		at++
	}
	if at < len(f) && f[at] == '<' {
		if i := bytes.IndexAny(f[at+1:], "<>"); i >= 0 && f[at+1+i] == '>' {
			address := f[at+1 : at+1+i]
			j := at + i + 2
			for j < len(f) && isSpace(f[j]) {
				j++
			}
			if j < len(f) && (f[j] == '"' || f[j] == '\'') {
				if stop := bytes.IndexByte(f[j+1:], f[j]); stop >= 0 {
					title = string(f[j+1 : j+1+stop])
					j += stop + 2
					for j < len(f) && isSpace(f[j]) {
						j++
					}
				}
			}
			if j < len(f) && f[j] == ')' {
				return string(unescape(bytes.TrimSpace(address), &p.escapes)), title, j + 1, true
			}
			title = ""
		}
	}
	// A quote can start a title, or be a part of the address. Both are possible until the end is known.
	depth, backup, backupEnd := 1, 1, -1
	var quote, other, last byte
	start, stop, otherStart, otherStop := -1, -1, -1, -1
	inTitle := false
	i := at
	for ; i < len(f); i++ {
		c := f[i]
		switch {
		case c == '\\' && i+1 < len(f):
			i++
			last = c
			continue
		case c == '(':
			if !inTitle {
				depth++
			} else if backup > 0 {
				backup--
			}
		case c == ')':
			if stop >= 0 && quote == last || otherStop >= 0 && other == last {
				depth = 0
			} else if !inTitle {
				depth--
			} else if backup > 0 {
				if backup--; backup == 0 {
					backupEnd = i
				}
			}
		case c == '"' || c == '\'':
			switch {
			case quote == 0:
				inTitle = true
				backup, depth = depth, 1
				start, quote = i, c
			case c != quote && other == 0:
				otherStart, other = i, c
			case c == quote:
				stop = i
			default:
				otherStop = i
			}
		}
		if depth == 0 {
			break
		}
		if c != ' ' {
			last = c
		}
	}
	address := f[at:min(i, len(f))]
	switch {
	case depth != 0 && backupEnd < 0:
		s.failures++
		return "", "", 0, false
	case depth != 0:
		address, i = f[at:backupEnd], backupEnd
	case stop >= 0 && quote == last:
		address, title = f[at:start], string(f[start+1:stop])
	case otherStop >= 0 && other == last:
		address, title = f[at:otherStart], string(f[otherStart+1:otherStop])
	}
	title = strings.Join(strings.Fields(string(unescape([]byte(title), &p.escapes))), " ")
	return string(unescape(bytes.TrimSpace(address), &p.escapes)), title, i + 1, true
}

func unescape(t []byte, escapes *[128]bool) []byte {
	if bytes.IndexByte(t, '\\') < 0 {
		return t
	}
	result := make([]byte, 0, len(t))
	for i := 0; i < len(t); i++ {
		if t[i] == '\\' && i+1 < len(t) && t[i+1] < 128 && escapes[t[i+1]] {
			i++
		}
		result = append(result, t[i])
	}
	return result
}

// angle reads `<https://…>`, `<name@site.org>`, a tag or a comment.
func (i inlineParser) angle(s *inlineState, at int, made func(*span, int) ast.Node) ast.Node {
	f := s.flat
	if bytes.HasPrefix(f[at:], []byte("<!--")) || bytes.HasPrefix(f[at:], []byte("<?")) {
		close := "-->"
		if f[at+1] == '?' {
			close = "?>"
		}
		if end := s.find(at+2, close); end > 0 {
			return made(&span{kind: markSpan}, end+len(close))
		}
		return nil
	}
	end := bytes.IndexAny(f[at+1:min(len(f), at+4096)], "<>")
	body := ""
	if end > 0 && f[at+1+end] == '>' {
		body = string(f[at+1 : at+1+end])
	}
	if scheme, rest, ok := strings.Cut(body, "://"); ok && scheme != "" && isScheme(scheme) && rest != "" {
		shown := body
		if i.magiclink && i.hideProtocol {
			shown = rest
		}
		return made(&span{kind: autoSpan, name: body, title: shown}, at+end+2)
	}
	if name, site, ok := strings.Cut(body, "@"); ok && name != "" && site != "" && !strings.ContainsAny(body, " !\n") &&
		!strings.Contains(site, "@") {
		body = strings.TrimPrefix(body, "mailto:")
		return made(&span{kind: autoSpan, name: "mailto:" + body, title: body}, at+end+2)
	}
	if t, ok := scanTag(f, at, true); ok {
		return made(&span{kind: rawSpan, text: f[at:t.end]}, t.end)
	}
	return nil
}

func isScheme(s string) bool {
	for i := range len(s) {
		if !isLetter(s[i]) && (i == 0 || !(s[i] >= '0' && s[i] <= '9') && s[i] != '+' && s[i] != '.' && s[i] != '-') {
			return false
		}
	}
	return s != ""
}

// dollar gives the place of the `$` that ends the formula, or 0.
func (i inlineParser) dollar(s *inlineState, at int) int {
	f := s.flat
	if s.failures > maxFailures || at+1 >= len(f) || i.smartMath && isSpace(f[at+1]) {
		return 0
	}
	for j, limit := at+1, s.nextCode(at); j < limit; j++ {
		if f[j] == '\\' {
			j++
		} else if f[j] == '$' {
			if j == at+1 || i.smartMath && isSpace(f[j-1]) {
				return 0
			}
			return j
		}
	}
	s.failures++
	return 0
}

// nextCode gives the place of the next code. A formula ends before it.
func (s *inlineState) nextCode(at int) int {
	for len(s.codes) > 0 && s.codes[0].end <= at {
		s.codes = s.codes[1:]
	}
	if len(s.codes) > 0 {
		return s.codes[0].open
	}
	return len(s.flat)
}

var emojis = definition.Github()

func (p *page) icon(at int) (*span, int) {
	f := p.inline.flat
	end := at + 1
	for end < len(f) && end < at+200 && (isWord(f[end]) || f[end] == '-' || f[end] == '+') {
		end++
	}
	if end == at+1 || end == len(f) || f[end] != ':' {
		return nil, 0
	}
	name := string(f[at+1 : end])
	if emoji, ok := emojis.Get(name); ok && emoji.IsUnicode() {
		return &span{kind: iconSpan, text: []byte(string(emoji.Unicode))}, end + 1
	}
	if sign := emojiNames[name]; sign != "" {
		return &span{kind: iconSpan, text: []byte(sign)}, end + 1
	}
	if p.hooks.Icon != nil {
		if html, ok := p.hooks.Icon(name); ok {
			return &span{kind: iconSpan, name: html}, end + 1
		}
	}
	return nil, 0
}

func (p *page) critics(at int, made func(*span, int) ast.Node) ast.Node {
	s := &p.inline
	f := s.flat
	if at+3 > len(f) || f[at+1] != f[at+2] {
		return nil
	}
	name, close := "", ""
	switch f[at+1] {
	case '+':
		name, close = "ins", "++}"
	case '-':
		name, close = "del", "--}"
	case '=':
		name, close = "mark", "==}"
	case '~':
		name, close = "del", "~~}"
	case '>':
		if end := s.find(at+3, "<<}"); end > 0 {
			return made(&span{kind: commentSpan, text: f[at+3 : end]}, end+3)
		}
		return nil
	default:
		return nil
	}
	end := s.find(at+3, close)
	if end < 0 || len(s.open) > 0 && s.open[len(s.open)-1].close < end {
		return nil
	}
	o := pending{mark: &span{kind: markSpan}, node: &span{kind: elementSpan, at: s.source(at), name: name}, close: end, end: end + 3}
	if f[at+1] == '~' {
		middle := bytes.Index(f[at+3:end], []byte("~>"))
		if middle < 0 {
			return nil
		}
		o.close, o.end, o.next, o.last = at+3+middle, at+3+middle+2, "ins", end
	}
	s.open = append(s.open, o)
	return made(o.mark, at+3)
}

// readKeys reads `++ctrl+alt+"Text"++`.
func (i inlineParser) readKeys(f []byte, at int) ([]string, int) {
	if at+2 >= len(f) || f[at+1] != '+' || at > 0 && f[at-1] == '\\' {
		return nil, 0
	}
	var parts []string
	for j := at + 2; j < len(f); {
		if f[j] == '"' || f[j] == '\'' {
			end := j + 1
			for end < len(f) && f[end] != f[j] {
				if f[end] == '\\' {
					end++
				}
				end++
			}
			if end >= len(f) || end-j > 1000 {
				return nil, 0
			}
			parts = append(parts, decode(strings.ReplaceAll(string(f[j+1:end]), `\`, "")))
			j = end + 1
		} else {
			end := j
			for end < len(f) && (isWord(f[end]) || f[end] == '-') {
				end++
			}
			if end == j || end-j > 100 {
				return nil, 0
			}
			name := i.keyName(string(f[j:end]))
			if name == "" {
				return nil, 0
			}
			parts = append(parts, name)
			j = end
		}
		if j >= len(f) || f[j] != '+' {
			return nil, 0
		}
		if j+1 < len(f) && f[j+1] == '+' {
			return parts, j + 2
		}
		j++
	}
	return nil, 0
}

func (i inlineParser) keyName(key string) string {
	if i.camelKeys {
		var b strings.Builder
		for n, r := range key {
			if unicode.IsUpper(r) {
				if n > 0 && key[n-1] != '-' {
					b.WriteByte('-')
				}
				r = unicode.ToLower(r)
			}
			b.WriteRune(r)
		}
		key = b.String()
	}
	for range 2 {
		if name := i.keyNames[key]; name != "" {
			return name
		}
		if name := keyNames[key]; name != "" {
			return name
		}
		if len(key) == 1 && (key[0] >= 'a' && key[0] <= 'z' || key[0] >= '0' && key[0] <= '9') {
			return strings.ToUpper(key)
		}
		key = keyAliases[key]
	}
	return ""
}

// address finds a plain address in the text: `https://…`, `www.…` or `name@site.org`.
func (i inlineParser) address(s *inlineState, parent ast.Node, reader text.Reader, at int) ast.Node {
	if s.inLink() {
		return nil
	}
	f := s.flat
	start := at
	if strings.IndexByte(" (\"'[*_~^:,", f[at]) >= 0 {
		start++
	}
	if start >= len(f) || start == at && at > 0 && (isWord(f[at-1]) || strings.IndexByte("-/+@.", f[at-1]) >= 0) {
		return nil
	}
	var n *span
	end := 0
	rest := f[start:]
	switch prefix := addressPrefix(rest); {
	case prefix == 0 || f[at] == ':' || f[at] == ',':
		if end = mailEnd(f, start); end > 0 {
			mail := string(f[start:end])
			n = &span{kind: autoSpan, name: "mailto:" + mail, title: mail}
		}
	default:
		if end = addressEnd(f, start, start+prefix); end > 0 {
			shown := string(f[start:end])
			n = &span{kind: autoSpan, name: shown, title: shown}
			if rest[0]|32 == 'w' {
				n.name = "http://" + shown
			} else if i.hideProtocol {
				_, n.title, _ = strings.Cut(shown, "://")
			}
		}
	}
	if n == nil {
		return nil
	}
	if start > at {
		_, position := reader.Position()
		ast.MergeOrAppendTextSegment(parent, position.WithStop(position.Start+1))
	}
	n.at = s.source(start)
	n.SetPos(n.at)
	s.seek(reader, end)
	return n
}

func addressPrefix(t []byte) int {
	for _, prefix := range []string{"https://", "http://", "ftp://", "ftps://", "www."} {
		if len(t) > len(prefix) && t[0]|32 == prefix[0] && strings.EqualFold(string(t[:len(prefix)]), prefix) {
			return len(prefix)
		}
	}
	return 0
}

func addressEnd(f []byte, start, domain int) int {
	if r, _ := utf8.DecodeRune(f[domain:]); !unicode.IsLetter(r) && !unicode.IsDigit(r) {
		return 0
	}
	end := domain
	for end < len(f) && !isSpace(f[end]) && f[end] != '<' && f[end] != '`' && f[end] != '\\' {
		end++
	}
	for end > domain {
		c := f[end-1]
		switch {
		case strings.IndexByte("?!.,:*_~^'\"", c) >= 0:
			end--
			continue
		case c == ';':
			i := end - 2
			for i > domain && isWord(f[i]) {
				i--
			}
			if end--; f[i] == '&' && i < end-1 {
				end = i
			}
			continue
		case c == ')' && bytes.Count(f[start:end], []byte(")")) > bytes.Count(f[start:end], []byte("(")),
			c == ']' && bytes.Count(f[start:end], []byte("]")) > bytes.Count(f[start:end], []byte("[")):
			// Many of them are no address.
			if end--; end < len(f)-64 && bytes.Count(f[end:min(end+64, len(f))], []byte{c}) == 64 {
				return 0
			}
			continue
		}
		break
	}
	return end
}

func mailEnd(f []byte, start int) int {
	i := start
	for i < len(f) && i < start+100 && (isWord(f[i]) || strings.IndexByte("-+.", f[i]) >= 0) {
		i++
	}
	if i == start || i >= len(f) || f[i] != '@' || f[start] == '.' || f[i-1] == '.' {
		return 0
	}
	end := i + 1
	for end < len(f) && end < i+254 && (isWord(f[end]) || f[end] == '-' || f[end] == '.' && f[end-1] != '.') {
		end++
	}
	if end < len(f) && (f[end] == '@' || isWord(f[end])) {
		return 0
	}
	for end > i+1 && !isLetter(f[end-1]) {
		end--
	}
	if bytes.IndexByte(f[i+1:end], '.') < 1 || end < len(f) && (f[end] == '-' || f[end] >= '0' && f[end] <= '9') {
		return 0
	}
	return end
}

// delimiterRule pairs marks for goldmark.
type delimiterRule struct {
	delimiter
	char byte
}

func (r *delimiterRule) IsDelimiter(c byte) bool { return c == r.char }

func (r *delimiterRule) CanOpenCloser(opener, closer *parser.Delimiter) bool {
	if opener.Char != closer.Char {
		return false
	}
	least := min(opener.Length, closer.Length)
	if r.one == "" {
		return least >= 2
	}
	return true
}

// spaceRule is for marks that cannot have a space between them, for example `H~2~O`. A space with a backslash is
// possible.
type spaceRule struct {
	*delimiterRule
	source []byte
}

func (r spaceRule) CanOpenCloser(opener, closer *parser.Delimiter) bool {
	if !r.delimiterRule.CanOpenCloser(opener, closer) {
		return false
	}
	if min(opener.Length, closer.Length) > 1 && r.two != "" {
		return true
	}
	between := r.source[opener.Segment.Stop:closer.Segment.Start]
	for i, c := range between {
		if isSpace(c) && (i == 0 || between[i-1] != '\\') {
			return false
		}
	}
	return true
}

func (r *delimiterRule) OnMatch(count int) ast.Node {
	name := r.one
	if count == 2 && r.two != "" {
		name = r.two
	}
	return &span{kind: elementSpan, name: name}
}

// sides says if a mark can open and close an element. The characters around it decide this.
func (r *delimiterRule) sides(f []byte, at, length int) (opens, closes bool) {
	before, after := ' ', ' '
	if at > 0 {
		before, _ = utf8.DecodeLastRune(f[:at])
	}
	if at+length < len(f) {
		after, _ = utf8.DecodeRune(f[at+length:])
	}
	spaceBefore, spaceAfter := unicode.IsSpace(before), unicode.IsSpace(after)
	opens, closes = !spaceAfter, !spaceBefore
	markBefore, markAfter := isMark(before), isMark(after)
	if r.punctuation {
		opens = opens && (!markAfter || spaceBefore || markBefore)
		closes = closes && (!markBefore || spaceAfter || markAfter)
	}
	if r.smart {
		opens = opens && !isName(before)
		closes = closes && !isName(after)
	}
	return opens, closes
}

func isMark(r rune) bool { return unicode.IsPunct(r) || unicode.IsSymbol(r) }

func isName(c rune) bool { return unicode.IsLetter(c) || unicode.IsNumber(c) }
