package markdown

import (
	"bytes"
	"regexp"
	"slices"
	"strings"

	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/text"
)

// blockParser gives goldmark the blocks of Python-Markdown. Python-Markdown does not read line by line: it cuts the
// text at the empty lines and gives each block to the first rule that fits. So this parser takes all lines, and
// makes the tree at the end. After that, goldmark reads the text of each block.
type blockParser struct{}

func (blockParser) Trigger() []byte { return nil }

func (blockParser) Open(ast.Node, text.Reader, parser.Context) (ast.Node, parser.State) {
	return &box{kind: rootBox}, parser.NoChildren
}

func (blockParser) Continue(_ ast.Node, reader text.Reader, _ parser.Context) parser.State {
	reader.AdvanceToEOL()
	return parser.Continue | parser.NoChildren
}

func (blockParser) Close(node ast.Node, _ text.Reader, context parser.Context) {
	p := context.Get(pageKey).(*page)
	root := node.(*box)
	b := &builder{page: p}
	b.chunk(root, slices.Clone(b.slashes(p.rawBlocks(p.fences()))))
	b.readFootnotes(root)
	b.numberFigures(root)
	p.finish(root)
}

func (blockParser) CanInterruptParagraph() bool { return true }
func (blockParser) CanAcceptIndentedLine() bool { return true }

type boxKind byte

const (
	rootBox boxKind = iota
	paragraphBox
	// textBox is text without a paragraph, for example in a list without empty lines.
	textBox
	headingBox
	listBox
	itemBox
	quoteBox
	ruleBox
	codeBox
	mathBox
	tocBox
	noteBox
	detailsBox
	titleBox
	tabsBox
	tabBox
	tableBox
	rowBox
	cellBox
	definitionsBox
	termBox
	definitionBox
	partBox
	footnotesBox
	footnoteBox
	criticBox
	figureBox
	captionBox
)

var boxNode = ast.NewNodeKind("Box")

// box is a block. One type for all blocks keeps the tree small.
type box struct {
	ast.BaseBlock
	kind     boxKind
	lines    []line
	segments *text.Segments
	depth    int
	attrs    *attributes
	part     *part
	// level is for a heading, and the start of a list.
	level int
	// on is: an ordered list, an open disclosure, a selected tab, a finished task, the first row, a number.
	on, task bool
	// name is the tone of a note, the id of a footnote or the element of a critic mark.
	name  string
	title string
	// side is where a note is beside the text.
	side   string
	number int
	refs   int
}

func (b *box) Kind() ast.NodeKind    { return boxNode }
func (b *box) Dump([]byte, int)      {}
func (b *box) Lines() *text.Segments { return b.segments }

// IsRaw is true if there is no text to read in this block.
func (b *box) IsRaw() bool { return b.segments == nil }

func (b *box) last() *box {
	last, _ := b.LastChild().(*box)
	return last
}

func (b *box) first() *box {
	first, _ := b.FirstChild().(*box)
	return first
}

func (b *box) add(child *box) *box {
	child.depth = b.depth + 1
	b.AppendChild(b, child)
	return child
}

// marks are the rules that a line can start, also in the middle of a block.
type marks uint16

const (
	noteMark marks = 1 << iota
	detailsMark
	tabMark
	headingMark
	ruleMark
	definitionMark
	quoteMark
	footnoteMark
	abbrMark
	referenceMark
	slashMark
	calloutMark
	markCount = iota
)

type block struct {
	lines []line
	// gap is the number of empty lines before the block.
	gap int
	// next is the first line with each mark. It moves only forward, so that a long block costs no more.
	next [markCount]int
	base int
	// loose is true if the lines after a heading in a list have lost their indent.
	loose bool
}

func (b *block) blank() bool { return len(b.lines) == 0 }

// find gives the first line with a mark, or -1.
func (b *block) find(mark marks) int {
	n := 0
	for m := mark; m > 1; m >>= 1 {
		n++
	}
	i := max(b.next[n]-b.base, 0)
	if i >= len(b.lines) {
		return -1
	}
	for i < len(b.lines) && b.lines[i].marks&mark == 0 {
		i++
	}
	b.next[n] = i + b.base
	if i == len(b.lines) {
		return -1
	}
	return i
}

// from gives the rest of the block from a line.
func (b block) from(i int) block {
	b.lines = b.lines[i:]
	b.base += i
	b.gap = 0
	return b
}

func (b block) to(i int) block {
	b.lines = b.lines[:i]
	return b
}

type state byte

const (
	noState state = iota
	tightState
	looseState
	cutState
	quoteState
)

type builder struct {
	*page
	states     []state
	inFootnote bool
}

func (b *builder) in(s state) bool { return len(b.states) > 0 && b.states[len(b.states)-1] == s }

func (b *builder) with(s state, work func()) {
	b.states = append(b.states, s)
	work()
	b.states = b.states[:len(b.states)-1]
}

func (b *builder) text(l line) []byte { return b.src[l.start:l.end] }

func (b *builder) indent(l line) int {
	i := l.start
	for i < l.end && b.src[i] == ' ' {
		i++
	}
	return i - l.start
}

// tidy makes a line of spaces an empty line.
func (b *builder) tidy(l line) line {
	if l.start+b.indent(l) == l.end {
		l.end = l.start
	}
	return l
}

// deep reports a block that has too many parents. The text stays, but the block does not nest.
func (b *builder) deep(parent *box, l line) bool {
	if parent.depth < maxDepth {
		return false
	}
	if !b.tooDeep {
		b.tooDeep = true
		b.issue(b.lineOf(l.start), "Limit Markdown nesting to %d levels.", maxDepth)
	}
	return true
}

var (
	noteLine       = regexp.MustCompile(`^!!! ?([\w\-]+(?: +[\w\-]+)*)(?: +"(.*?)")? *$`)
	detailsLine    = regexp.MustCompile(`^\?{3}(\+)? ?(?:([\w\-]+(?: +[\w\-]+)*?)?(?: +"(.*?)")|([\w\-]+(?: +[\w\-]+)*?)) *$`)
	tabLine        = regexp.MustCompile(`^={3}(\+!|!\+|\+|!)? +"(.*?)" *$`)
	footnoteLine   = regexp.MustCompile(`^ {0,3}\[\^([^\]]*)\]: *(.*)$`)
	abbrLine       = regexp.MustCompile(`^\*\[([^\\]*?)\] ?: *(.*)$`)
	referenceLabel = regexp.MustCompile(`^ {0,3}\[([^\[\]]*)\]: *`)
	referenceRest  = regexp.MustCompile(`^(\S+) *(?:"(.*)" *|'(.*)' *|\((.*)\) *)?$`)
	referenceTitle = regexp.MustCompile(`^ *(?:"(.*)"|'(.*)'|\((.*)\)) *$`)
	alertLine      = regexp.MustCompile(`^\[!([A-Z]+)\]$`)
)

// mark finds what a line can start.
func (b *builder) mark(l line) marks {
	if l.blank() {
		return 0
	}
	t := b.text(l)
	space := 0
	for space < len(t) && t[space] == ' ' {
		space++
	}
	if space > 3 {
		return 0
	}
	c := t[space]
	if l.part != nil && l.part.kind == slashPart {
		return slashMark
	}
	if l.part != nil && c != '>' {
		return 0
	}
	switch c {
	case '!':
		if b.admonition && space == 0 && bytes.HasPrefix(t, []byte("!!!")) && noteLine.Match(t) {
			return noteMark
		}
	case '?':
		if b.details && space == 0 && bytes.HasPrefix(t, []byte("???")) && detailsLine.Match(t) {
			return detailsMark
		}
	case '=':
		if b.tabbed && space == 0 && bytes.HasPrefix(t, []byte("===")) && tabLine.Match(t) {
			return tabMark
		}
	case '#':
		if space == 0 {
			if b.saneHeadings {
				rest := bytes.TrimLeft(t, "#")
				if len(t)-len(rest) > 6 || len(rest) > 0 && rest[0] != ' ' {
					return 0
				}
			}
			return headingMark
		}
	case '>':
		if b.callouts && calloutLine.Match(t) {
			return quoteMark | calloutMark
		}
		return quoteMark
	case ':':
		if b.defs && space+1 < len(t) && t[space+1] == ' ' {
			return definitionMark
		}
	case '[':
		if b.footnotes && space+1 < len(t) && t[space+1] == '^' {
			if footnoteLine.Match(t) {
				return footnoteMark
			}
			return 0
		}
		if i := bytes.IndexByte(t, ']'); i > 0 && i+1 < len(t) && t[i+1] == ':' {
			return referenceMark
		}
	case '-', '_', '*':
		if isRule(t[space:], c) {
			return ruleMark
		}
		if c == '*' && b.abbr && space == 0 && len(t) > 1 && t[1] == '[' {
			return abbrMark
		}
	}
	return 0
}

func isRule(t []byte, c byte) bool {
	count, spaces := 0, 0
	for _, d := range t {
		switch d {
		case c:
			if spaces > 2 {
				return false
			}
			spaces = 0
			count++
		case ' ':
			spaces++
		default:
			return false
		}
	}
	return count >= 3
}

// chunk cuts lines into blocks at the empty lines.
func (b *builder) chunk(parent *box, lines []line) {
	var blocks []block
	gap := 0
	for i := 0; i < len(lines); {
		if lines[i].blank() {
			gap++
			i++
			continue
		}
		j := i
		for j < len(lines) && !lines[j].blank() {
			j++
		}
		blocks = append(blocks, block{lines: lines[i:j:j], gap: gap})
		gap = 0
		i = j
	}
	b.blocks(parent, blocks)
}

func (b *builder) one(parent *box, bl block) { b.blocks(parent, []block{bl}) }

func (b *builder) blocks(parent *box, blocks []block) {
	for i := range blocks {
		blocks[i].next, blocks[i].base = [markCount]int{}, 0
		for j := range blocks[i].lines {
			blocks[i].lines[j].marks = b.mark(blocks[i].lines[j])
		}
	}
	slices.Reverse(blocks)
	q := &queue{blocks}
	for len(q.blocks) > 0 {
		bl := q.pop()
		for !bl.blank() && bl.lines[0].blank() {
			bl = bl.from(1)
		}
		if !bl.blank() {
			b.block(parent, bl, q)
		}
	}
}

type queue struct{ blocks []block }

func (q *queue) pop() block {
	last := q.blocks[len(q.blocks)-1]
	q.blocks = q.blocks[:len(q.blocks)-1]
	return last
}

func (q *queue) push(bl block) {
	if !bl.blank() {
		q.blocks = append(q.blocks, bl)
	}
}

// cut takes an indent from the first lines, and gives the lines after them.
func (b *builder) cut(lines []line, indent int) (inside, rest []line) {
	i := 0
	for i < len(lines) && (lines[i].blank() || b.indent(lines[i]) >= indent) {
		if !lines[i].blank() {
			lines[i].start += indent
		}
		i++
	}
	return lines[:i:i], lines[i:]
}

// loose takes an indent from each line that has it.
func (b *builder) loose(lines []line, indent int) []line {
	for i := range lines {
		if !lines[i].blank() && b.indent(lines[i]) >= indent {
			lines[i].start += indent
		}
	}
	return lines
}

// block gives a block to the first rule that fits. The order is that of Python-Markdown.
func (b *builder) block(parent *box, bl block, q *queue) {
	first := bl.lines[0]
	if first.part != nil && first.part.kind == elementPart {
		b.element(parent, first)
		q.push(bl.from(1))
		return
	}
	for _, rule := range [...]struct {
		mark marks
		kind boxKind
	}{{noteMark, noteBox}, {detailsMark, detailsBox}, {tabMark, tabsBox}} {
		if i := bl.find(rule.mark); i >= 0 && !b.deep(parent, bl.lines[i]) {
			if i > 0 {
				b.one(parent, bl.to(i))
			}
			b.container(parent, bl.from(i), rule.kind, q)
			return
		}
	}
	indent := b.indent(first)
	if indent >= 4 {
		if b.more(parent, bl, indent, q) || b.nested(parent, bl, indent) {
			return
		}
		b.code(parent, bl, q)
		return
	}
	if i := bl.find(slashMark); i >= 0 {
		b.before(parent, bl, i)
		b.slash(parent, bl.lines[i])
		q.push(bl.from(i + 1))
		return
	}
	if first.part == nil && b.math && b.mathBlock(parent, bl) || b.table(parent, bl) || b.critics(parent, bl, q) {
		return
	}
	if i := bl.find(headingMark); i >= 0 {
		b.before(parent, bl, i)
		b.heading(parent, bl.lines[i])
		rest := bl.from(i + 1)
		if b.in(looseState) && !rest.loose {
			rest.loose = true
			b.loose(rest.lines, 4)
			for j := range rest.lines {
				rest.lines[j].marks = b.mark(rest.lines[j])
			}
			rest.next = [markCount]int{}
		}
		q.push(rest)
		return
	}
	if len(bl.lines) > 1 && first.part == nil {
		if level := b.underline(bl.lines[1]); level > 0 {
			h := parent.add(&box{kind: headingBox, level: level})
			h.setText(b.page, []line{first})
			q.push(bl.from(2))
			return
		}
	}
	if i := bl.find(ruleMark); i >= 0 {
		b.before(parent, bl, i)
		parent.add(&box{kind: ruleBox})
		q.push(bl.from(i + 1))
		return
	}
	if first.part == nil {
		if kind, _ := b.item(first, 0); kind != 0 && !b.deep(parent, first) {
			b.list(parent, bl, kind == '1')
			return
		}
	}
	if i := bl.find(definitionMark); i >= 0 && !b.deep(parent, bl.lines[i]) && b.definition(parent, bl, i, q) {
		return
	}
	if b.callouts && b.callout(parent, bl, bl.find(calloutMark)) {
		return
	}
	if i := bl.find(quoteMark); i >= 0 && !b.deep(parent, bl.lines[i]) {
		b.before(parent, bl, i)
		b.quote(parent, bl.from(i))
		return
	}
	if i := bl.find(footnoteMark); i >= 0 && !b.inFootnote {
		b.footnote(parent, bl, i, q)
		return
	}
	if i := bl.find(abbrMark); i >= 0 {
		if used := b.abbreviation(bl.lines[i:]); used > 0 {
			q.push(bl.from(i + used))
			q.push(bl.to(i))
			return
		}
	}
	for i := bl.find(referenceMark); i >= 0; {
		if used := b.reference(bl.lines[i:]); used > 0 {
			q.push(bl.from(i + used))
			q.push(bl.to(i))
			return
		}
		// This line is only text. Take the mark away to find the next one.
		bl.lines[i].marks &^= referenceMark
		i = bl.find(referenceMark)
	}
	b.paragraph(parent, bl.lines)
}

func (b *builder) before(parent *box, bl block, i int) {
	if i > 0 {
		b.one(parent, bl.to(i))
	}
}

// more adds a block with an indent to the note, the disclosure or the tab before it.
func (b *builder) more(parent *box, bl block, indent int, q *queue) bool {
	target := parent.last()
	if target == nil {
		return false
	}
	switch target.kind {
	case noteBox, detailsBox:
	case tabsBox:
		target = target.last()
	default:
		return false
	}
	depth := 0
	for last := target.last(); last != nil && indent-depth >= 8 && last.last() != nil &&
		(last.kind == listBox || last.kind == definitionsBox); last = target.last() {
		target = last.last()
		depth += 4
	}
	inside, rest := b.cut(bl.lines, depth+4)
	target.wrap()
	b.chunk(target, inside)
	q.push(bl.from(len(bl.lines) - len(rest)))
	return true
}

// wrap makes a paragraph of the text of a list item.
func (b *box) wrap() {
	if b.kind != itemBox && b.kind != definitionBox {
		return
	}
	if first := b.first(); first != nil && first.kind == textBox {
		first.kind = paragraphBox
	}
}

func (b *box) isList() bool { return b.kind == listBox || b.kind == definitionsBox }
func (b *box) isItem() bool { return b.kind == itemBox || b.kind == definitionBox }

// nested adds a block with an indent to the list before it.
func (b *builder) nested(parent *box, bl block, indent int) bool {
	last := parent.last()
	if b.in(cutState) || !parent.isItem() && (last == nil || !last.isList()) {
		return false
	}
	level := 0
	if b.in(tightState) {
		level = 1
	}
	target := parent
	for indent/4 > level {
		child := target.last()
		if child == nil || !child.isList() && !child.isItem() {
			break
		}
		if child.isList() {
			level++
		}
		target = child
	}
	b.loose(bl.lines, 4*level)
	b.with(cutState, func() {
		switch {
		case parent.isItem():
			if last != nil && last.isList() {
				b.one(last, bl)
			} else {
				b.one(parent, bl)
			}
		case target.isItem():
			b.one(target, bl)
		case target.last() != nil && target.last().isItem():
			target.last().wrap()
			b.chunk(target.last(), bl.lines)
		default:
			b.one(target.add(&box{kind: target.itemKind()}), bl)
		}
	})
	return true
}

func (b *box) itemKind() boxKind {
	if b.kind == definitionsBox {
		return definitionBox
	}
	return itemBox
}

func (b *builder) code(parent *box, bl block, q *queue) {
	inside, _ := b.cut(bl.lines, 4)
	code := parent.last()
	if code == nil || code.kind != codeBox {
		code = parent.add(&box{kind: codeBox})
	} else {
		for range max(bl.gap, 1) {
			code.lines = append(code.lines, line{})
		}
	}
	for _, l := range inside {
		if l.part == nil || l.part.kind != fencePart && l.part.kind != slashPart {
			code.lines = append(code.lines, l)
			continue
		}
		// A fence or a block in code is only text.
		taken := l.start - b.lines[l.part.first].start
		for _, l := range b.lines[l.part.first : l.part.last+1] {
			l.start += min(taken, l.end-l.start, b.indent(l))
			code.lines = append(code.lines, l)
		}
	}
	q.push(bl.from(len(inside)))
}

func (b *builder) heading(parent *box, l line) {
	t := b.text(l)
	level := 0
	for level < len(t) && level < 6 && t[level] == '#' {
		level++
	}
	l.start += level
	for l.end > l.start && b.src[l.end-1] == '#' && b.src[l.end-2] != '\\' {
		l.end--
	}
	h := parent.add(&box{kind: headingBox, level: level})
	h.setText(b.page, []line{l})
}

func (b *builder) underline(l line) int {
	if l.part != nil || l.blank() {
		return 0
	}
	t := bytes.TrimRight(b.text(l), " ")
	for _, c := range t {
		if c != t[0] || c != '=' && c != '-' {
			return 0
		}
	}
	if t[0] == '=' {
		return 1
	}
	return 2
}

// item reads the mark of a list item after an indent. It gives '1' or '-', and the length of the mark.
func (b *builder) item(l line, indent int) (kind byte, length int) {
	if l.part != nil {
		return 0, 0
	}
	t := b.text(l)
	i := 0
	for i < len(t) && t[i] == ' ' {
		i++
	}
	if i < indent || i > indent+3 || i == len(t) {
		return 0, 0
	}
	if t[i] >= '0' && t[i] <= '9' {
		kind = '1'
		for i < len(t) && t[i] >= '0' && t[i] <= '9' {
			i++
		}
		if i == len(t) || t[i] != '.' {
			return 0, 0
		}
	} else if t[i] == '*' || t[i] == '+' || t[i] == '-' {
		kind = '-'
	} else {
		return 0, 0
	}
	i++
	if i == len(t) || t[i] != ' ' {
		return 0, 0
	}
	for i < len(t) && t[i] == ' ' {
		i++
	}
	return kind, i
}

func (b *builder) list(parent *box, bl block, ordered bool) {
	// An item is a run of lines. The indent of its first line says if it belongs to the item before it.
	var items [][]line
	begin := 0
	number := bytes.TrimLeft(b.text(bl.lines[0]), " ")
	for i := range bl.lines {
		kind, length := b.item(bl.lines[i], 0)
		if kind != 0 && (!b.sane || i == 0 || (kind == '1') == ordered) {
			if i > 0 {
				items = append(items, bl.lines[begin:i:i])
			}
			bl.lines[i].start += length
			// An empty item keeps its line, or it would divide the block.
			begin = i
		} else if kind, _ := b.item(bl.lines[i], 4); kind != 0 && i > 0 && b.indent(bl.lines[begin]) < 4 {
			items = append(items, bl.lines[begin:i:i])
			begin = i
		}
	}
	items = append(items, bl.lines[begin:])

	list := parent.last()
	switch {
	case list != nil && list.kind == listBox && (!b.sane || list.on == ordered):
		if last := list.last(); last != nil {
			last.wrap()
			if tail := last.last(); tail != nil && tail.kind == textBox {
				tail.kind = paragraphBox
			}
		}
		b.with(looseState, func() { b.one(list.add(&box{kind: itemBox}), block{lines: items[0]}) })
		items = items[1:]
	case parent.kind == listBox:
		list = parent
	default:
		list = parent.add(&box{kind: listBox, on: ordered, level: 1})
		if b.sane && ordered {
			list.level = 0
			for i := 0; i < min(len(number), 9) && number[i] >= '0' && number[i] <= '9'; i++ {
				list.level = list.level*10 + int(number[i]-'0')
			}
		}
	}
	b.with(tightState, func() {
		for _, item := range items {
			if last := list.last(); last != nil && !item[0].blank() && b.indent(item[0]) >= 4 {
				b.one(last, block{lines: item})
			} else {
				b.one(list.add(&box{kind: itemBox}), block{lines: item})
			}
		}
	})
}

var calloutLine = regexp.MustCompile(`^(?: {0,3}>([!?])? ?)?([A-Z]{2,}):(?: (.*))?$`)

// callout reads `> NOTE: text`, or `NOTE: text` at the start of a block. With `>?` or `>!` it is a disclosure. A bold
// text at the start is the title. The line with the mark is i, or -1.
func (b *builder) callout(parent *box, bl block, i int) bool {
	quoted := true
	if l := bl.lines[0]; i != 0 && l.part == nil && !b.in(quoteState) && l.marks&quoteMark == 0 && calloutLine.Match(b.text(l)) {
		i, quoted = 0, false
	}
	if i < 0 || b.deep(parent, bl.lines[i]) {
		return false
	}
	t := b.text(bl.lines[i])
	m := calloutLine.FindSubmatchIndex(t)
	b.before(parent, bl, i)
	kind := string(t[m[4]:m[5]])
	made := parent.add(&box{kind: noteBox, name: tones[strings.ToLower(kind)], title: titled(kind)})
	if made.name == "" {
		made.name = "info"
	}
	if m[2] >= 0 {
		made.kind, made.on = detailsBox, t[m[2]] == '!'
	}
	lines := bl.lines[i:]
	if quoted {
		b.unquote(lines[1:])
	}
	first := &lines[0]
	if m[6] < 0 {
		first.end = first.start
	} else {
		first.start += m[6]
		*first = b.tidy(*first)
	}
	if rest, ok := bytes.CutPrefix(b.text(*first), []byte("**")); ok {
		if end := bytes.Index(rest, []byte("**")); end > 0 {
			title := line{start: first.start + 2, end: first.start + 2 + end}
			if !b.keepPeriod && b.src[title.end-1] == '.' {
				title.end--
			}
			made.add(&box{kind: titleBox}).setText(b.page, []line{title})
			first.start += end + 4
			*first = b.tidy(*first)
		}
	}
	b.with(quoteState, func() { b.chunk(made, b.slashes(lines)) })
	return true
}

// unquote takes `>` from the start of the lines.
func (b *builder) unquote(lines []line) {
	for i := range lines {
		t := b.text(lines[i])
		space := b.indent(lines[i])
		if space > 3 || space == len(t) || t[space] != '>' {
			continue
		}
		space++
		if space < len(t) && t[space] == ' ' {
			space++
		}
		lines[i].start += space
		if len(bytes.TrimSpace(b.text(lines[i]))) == 0 && lines[i].part == nil {
			lines[i].end = lines[i].start
		}
	}
}

func (b *builder) quote(parent *box, bl block) {
	lines := bl.lines
	b.unquote(lines)
	quote := parent.last()
	if m := alertLine.FindSubmatch(bytes.TrimRight(b.text(lines[0]), " ")); m != nil && alerts[string(m[1])] != "" {
		name := string(m[1])
		quote = parent.add(&box{kind: noteBox, name: alerts[name], title: name[:1] + strings.ToLower(name[1:])})
		lines = lines[1:]
	} else if quote == nil || quote.kind != quoteBox {
		quote = parent.add(&box{kind: quoteBox})
	}
	b.with(quoteState, func() { b.chunk(quote, b.slashes(lines)) })
}

var alerts = map[string]string{
	"NOTE": "info", "TIP": "success", "IMPORTANT": "info", "WARNING": "warning", "CAUTION": "danger",
}

// tones gives the kinds of notes of Material for MkDocs their meaning. Another kind is `info`.
var tones = map[string]string{
	"tip": "success", "hint": "success", "important": "success", "success": "success", "check": "success",
	"done": "success", "question": "neutral", "help": "neutral", "faq": "neutral", "example": "neutral",
	"quote": "neutral", "cite": "neutral", "warning": "warning", "caution": "warning", "attention": "warning",
	"failure": "danger", "fail": "danger", "missing": "danger", "danger": "danger", "error": "danger", "bug": "danger",
}

// container starts a note, a disclosure or a tab.
func (b *builder) container(parent *box, bl block, kind boxKind, q *queue) {
	first := bl.lines[0]
	t := b.text(first)
	made := &box{kind: kind}
	title := [2]int{-1, -1}
	var names []string
	switch kind {
	case noteBox:
		m := noteLine.FindSubmatchIndex(t)
		names = strings.Fields(strings.ToLower(string(t[m[2]:m[3]])))
		title = [2]int{m[4], m[5]}
	case detailsBox:
		m := detailsLine.FindSubmatchIndex(t)
		made.on = m[2] >= 0
		title = [2]int{m[6], m[7]}
		for _, group := range []int{4, 8} {
			if m[group] >= 0 {
				names = strings.Fields(strings.ToLower(string(t[m[group]:m[group+1]])))
			}
		}
	case tabsBox:
		m := tabLine.FindSubmatchIndex(t)
		special := ""
		if m[2] >= 0 {
			special = string(t[m[2]:m[3]])
		}
		title = [2]int{m[4], m[5]}
		made = b.tab(parent, strings.Contains(special, "!"), strings.Contains(special, "+"))
	}
	if kind != tabsBox {
		parent.add(made)
	}
	if len(names) > 0 {
		if made.name = tones[names[0]]; made.name == "" {
			made.name = "info"
		}
		if slices.Contains(names, "inline") {
			made.side = "start"
			if slices.Contains(names, "end") {
				made.side = "end"
			}
		}
	}
	if title[0] >= 0 {
		if title[0] < title[1] {
			made.add(&box{kind: titleBox}).setText(b.page, []line{{start: first.start + title[0], end: first.start + title[1]}})
		}
	} else if len(names) > 0 {
		made.title = strings.ToUpper(names[0][:1]) + names[0][1:]
	}
	inside, rest := b.cut(bl.lines[1:], 4)
	b.chunk(made, inside)
	q.push(bl.from(len(bl.lines) - len(rest)))
}

func (b *builder) definition(parent *box, bl block, i int, q *queue) bool {
	terms := bl.lines[:i:i]
	last := parent.last()
	if i == 0 && last == nil {
		return false
	}
	mode := tightState
	var raw *box
	if i == 0 && (last.kind == paragraphBox || last.kind == partBox && last.part.kind == rawPart) {
		mode = looseState
		terms = last.lines
		if last.kind == partBox {
			raw = last
		}
		parent.RemoveChild(parent, last)
		last = parent.last()
	}
	first := bl.lines[i]
	first.start += b.indent(first) + 1
	first = b.tidy(first)
	first.start += min(b.indent(first), 3)
	rest := bl.from(i + 1)
	body := rest.lines
	if len(body) > 0 {
		if t := b.text(body[0]); b.indent(body[0]) < 4 && t[b.indent(body[0])] != ':' {
			rest.lines = nil
		} else {
			body, rest.lines = b.cut(body, 4)
			rest.base += len(body)
		}
	}
	list := last
	if list == nil || list.kind != definitionsBox {
		list = parent.add(&box{kind: definitionsBox})
	} else if d := list.last(); len(terms) == 0 && raw == nil && d != nil && d.kind == definitionBox && d.last() != nil && d.last().kind != textBox {
		mode = looseState
	}
	for _, term := range terms {
		list.add(&box{kind: termBox}).setText(b.page, []line{term})
	}
	if raw != nil {
		list.add(&box{kind: termBox}).add(raw)
	}
	body = append([]line{first}, body...)
	if first.blank() {
		body = body[1:]
	}
	item := list.add(&box{kind: definitionBox})
	b.with(mode, func() { b.one(item, block{lines: body}) })
	q.push(rest)
	return true
}

func (b *builder) footnote(parent *box, bl block, i int, q *queue) {
	first := bl.lines[i]
	m := footnoteLine.FindSubmatchIndex(b.text(first))
	id := string(b.text(first)[m[2]:m[3]])
	number := b.lineOf(first.start)
	first.start += m[4]
	first = b.tidy(first)
	var body []line
	if !first.blank() {
		body = append(body, first)
	}
	rest := bl.from(i + 1)
	end := rest.find(footnoteMark)
	if end < 0 {
		end = len(rest.lines)
	}
	body = append(body, b.loose(rest.lines[:end:end], 4)...)
	if end == len(rest.lines) {
		for len(q.blocks) > 0 {
			next := q.blocks[len(q.blocks)-1]
			if b.indent(next.lines[0]) < 4 {
				break
			}
			q.pop()
			for range max(next.gap, 1) {
				body = append(body, line{})
			}
			body = append(body, b.loose(next.lines, 4)...)
		}
	} else {
		q.push(rest.from(end))
	}
	q.push(bl.to(i))
	if b.notes == nil {
		b.notes = map[string]*box{}
	}
	if old := b.notes[id]; old != nil {
		b.issue(number, "Rename the duplicate footnote %s.", id)
		old.lines = body
		return
	}
	note := &box{kind: footnoteBox, name: id, lines: body, number: len(b.noteOrder) + 1}
	b.notes[id] = note
	b.noteOrder = append(b.noteOrder, note)
}

// footnotes reads the text of the footnotes, after all definitions are known.
func (b *builder) readFootnotes(root *box) {
	if len(b.noteOrder) == 0 {
		return
	}
	b.inFootnote = true
	notes := root.add(&box{kind: footnotesBox})
	for _, note := range b.noteOrder {
		notes.add(note)
		lines := note.lines
		note.lines = nil
		b.chunk(note, lines)
	}
}

func (b *builder) abbreviation(lines []line) int {
	m := abbrLine.FindSubmatch(b.text(lines[0]))
	if m == nil {
		return 0
	}
	used := 1
	title := string(bytes.TrimSpace(m[2]))
	if title == "" && len(lines) > 1 && lines[1].part == nil {
		title = string(bytes.TrimSpace(b.text(lines[1])))
		used = 2
	}
	name := string(bytes.TrimSpace(m[1]))
	if title == "" || name == "" {
		return 0
	}
	if b.abbrs == nil {
		b.abbrs = map[string]string{}
	}
	if title == "''" || title == `""` {
		title = ""
	}
	b.abbrs[name] = title
	return used
}

// reference reads the address of a link that has a name. The address and the title can be in the next lines.
func (b *builder) reference(lines []line) int {
	label := referenceLabel.FindSubmatchIndex(b.text(lines[0]))
	if label == nil {
		return 0
	}
	name := string(b.text(lines[0])[label[2]:label[3]])
	text := b.text(lines[0])[label[1]:]
	used := 1
	if len(text) == 0 {
		if len(lines) < 2 || lines[1].part != nil {
			return 0
		}
		text = bytes.TrimLeft(b.text(lines[1]), " ")
		used = 2
	}
	m := referenceRest.FindSubmatch(text)
	if m == nil {
		return 0
	}
	title := string(m[2]) + string(m[3]) + string(m[4])
	if len(bytes.TrimRight(text, " ")) == len(m[1]) && len(lines) > used && lines[used].part == nil {
		if t := referenceTitle.FindSubmatch(b.text(lines[used])); t != nil {
			title = string(t[1]) + string(t[2]) + string(t[3])
			used++
		}
	}
	if b.refs == nil {
		b.refs = map[string]reference{}
	}
	b.refs[labelName(name)] = reference{strings.TrimRight(strings.TrimLeft(string(m[1]), "<"), ">"), title}
	return used
}

func labelName(name string) string { return strings.Join(strings.Fields(strings.ToLower(name)), " ") }

// element reads the Markdown in an element of raw HTML.
func (b *builder) element(parent *box, l line) {
	made := parent.add(&box{kind: partBox, part: l.part, attrs: l.part.attrs})
	lines := l.part.lines
	if l.part.mode == spanMode {
		b.with(tightState, func() {
			for i := 0; i < len(lines); {
				if lines[i].part != nil && lines[i].part.kind == elementPart {
					b.element(made, lines[i])
					i++
					continue
				}
				j := i
				for j < len(lines) && (lines[j].part == nil || lines[j].part.kind != elementPart) {
					j++
				}
				b.paragraph(made, slices.DeleteFunc(slices.Clone(lines[i:j]), line.blank))
				i = j
			}
		})
		return
	}
	b.with(noState, func() { b.chunk(made, b.slashes(lines)) })
}

// paragraph is the last rule. A fence or raw HTML in the lines divides the text.
func (b *builder) paragraph(parent *box, lines []line) {
	kind := paragraphBox
	if b.in(tightState) {
		kind = textBox
	}
	for i := 0; i < len(lines); {
		if part := lines[i].part; part != nil {
			if part.kind == elementPart {
				b.element(parent, lines[i])
			} else if part.kind == slashPart {
				b.slash(parent, lines[i])
			} else {
				parent.add(&box{kind: partBox, part: part})
			}
			i++
			continue
		}
		j := i
		for j < len(lines) && lines[j].part == nil {
			j++
		}
		text := lines[i:j:j]
		i = j
		last := parent.last()
		switch {
		case kind == paragraphBox && len(text) == 1 && b.tocMarker != "" && string(bytes.TrimSpace(b.text(text[0]))) == b.tocMarker:
			parent.add(&box{kind: tocBox})
		case kind == textBox && last != nil && last.kind == textBox:
			last.setText(b.page, append(last.lines, text...))
		default:
			parent.add(&box{kind: kind}).setText(b.page, text)
		}
	}
}

// setText gives a block the lines that goldmark reads. The lines lose the spaces around the text.
func (b *box) setText(p *page, lines []line) {
	b.lines = lines
	b.fill(p)
}

func (b *box) fill(p *page) {
	b.segments = nil
	if len(b.lines) == 0 {
		return
	}
	first, last := &b.lines[0], &b.lines[len(b.lines)-1]
	for first.start < first.end && isSpace(p.src[first.start]) {
		first.start++
	}
	for last.end > last.start && isSpace(p.src[last.end-1]) {
		last.end--
	}
	segments := text.NewSegments()
	for i, l := range b.lines {
		if i < len(b.lines)-1 {
			l.end++
		}
		if l.start < l.end {
			segments.Append(text.NewSegment(l.start, l.end))
		}
	}
	if segments.Len() > 0 {
		b.segments = segments
	}
}

func (b *builder) mathBlock(parent *box, bl block) bool {
	first := b.text(bl.lines[0])
	end := ""
	skip := 2
	switch {
	case bytes.HasPrefix(first, []byte("$$")):
		end = "$$"
	case bytes.HasPrefix(first, []byte(`\[`)):
		end = `\]`
	case bytes.HasPrefix(first, []byte(`\begin{`)):
		name, _, ok := bytes.Cut(first[7:], []byte("}"))
		if !ok || len(name) == 0 {
			return false
		}
		end, skip = `\end{`+string(name)+"}", 0
	default:
		return false
	}
	var t []byte
	for i, l := range bl.lines {
		if l.part != nil {
			return false
		}
		if i > 0 {
			t = append(t, '\n')
		}
		t = append(t, b.text(l)...)
	}
	t = bytes.TrimRight(t, " ")
	// The end must be at the end of the block, and only there.
	if i := bytes.Index(t[2:], []byte(end)); i < 1 || i+2+len(end) != len(t) {
		return false
	}
	if skip > 0 {
		t = t[2 : len(t)-2]
	}
	parent.add(&box{kind: mathBox, title: string(t)})
	return true
}

var criticBlocks = map[string]string{"{++": "ins", "{--": "del", "{==": "mark"}

// critics reads a mark that has its own lines and blocks between them.
func (b *builder) critics(parent *box, bl block, q *queue) bool {
	if !b.critic || len(bl.lines) != 1 || bl.lines[0].part != nil {
		return false
	}
	open := string(bytes.TrimSpace(b.text(bl.lines[0])))
	name := criticBlocks[open]
	if name == "" || b.deep(parent, bl.lines[0]) {
		return false
	}
	close := open[1:] + "}"
	for i := len(q.blocks) - 1; i >= 0; i-- {
		next := q.blocks[i]
		if len(next.lines) != 1 || string(bytes.TrimSpace(b.text(next.lines[0]))) != close {
			continue
		}
		inside := slices.Clone(q.blocks[i+1:])
		slices.Reverse(inside)
		q.blocks = q.blocks[:i]
		b.blocks(parent.add(&box{kind: criticBox, name: name}), inside)
		return true
	}
	return false
}

var taskMark = regexp.MustCompile(`^\[([xX ])\] +`)

// finish reads the marks at the start and the end of a text: tasks and attributes. They are not for goldmark.
func (p *page) finish(b *box) {
	for child := b.first(); child != nil; child, _ = child.NextSibling().(*box) {
		p.finish(child)
	}
	if first := b.first(); p.tasks && b.kind == itemBox && first != nil && len(first.lines) > 0 &&
		(first.kind == textBox || first.kind == paragraphBox) {
		l := &first.lines[0]
		if m := taskMark.FindSubmatchIndex(p.src[l.start:l.end]); m != nil {
			b.task, b.on = true, p.src[l.start+1] != ' '
			l.start += m[1]
			first.fill(p)
		}
	}
	if !p.attrs {
		return
	}
	switch b.kind {
	case headingBox, cellBox, termBox:
		if len(b.lines) != 1 {
			break
		}
		l := &b.lines[0]
		if a, length := endAttributes(p.src[l.start:l.end]); a != nil && length > 0 {
			b.attrs = a
			l.end = l.start + length
			if b.kind == headingBox {
				l.end = l.start + len(bytes.TrimRight(p.src[l.start:l.end], "# "))
			}
			b.fill(p)
		}
	case paragraphBox:
		b.attrs = p.lastLine(b)
	case itemBox, definitionBox, quoteBox, noteBox, tabBox, partBox:
		text := b.last()
		for child := b.first(); child != nil; child, _ = child.NextSibling().(*box) {
			if child.isList() {
				text, _ = child.PreviousSibling().(*box)
				break
			}
		}
		if text != nil && text.kind == textBox {
			if a := p.lastLine(text); a != nil {
				b.attrs = b.attrs.merge(a)
			}
		}
	}
	if b.attrs != nil && b.attrs.id != "" {
		p.use(b.attrs.id)
	}
}

// lastLine reads the attributes of a paragraph, which have their own line at its end.
func (p *page) lastLine(b *box) *attributes {
	if len(b.lines) < 2 {
		return nil
	}
	l := b.lines[len(b.lines)-1]
	a, length := endAttributes(bytes.TrimLeft(p.src[l.start:l.end], " "))
	if a == nil || length > 0 {
		return nil
	}
	b.lines = b.lines[:len(b.lines)-1]
	b.fill(p)
	return a
}

func (p *page) use(id string) {
	if p.usedIDs == nil {
		p.usedIDs = map[string]bool{}
	}
	p.usedIDs[id] = true
}
