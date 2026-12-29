package markdown

import (
	"bytes"
	"fmt"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
	"unicode"

	"github.com/goccy/go-yaml"
)

// This file has the blocks of `pymdownx.blocks`: `/// name | title`, lines with options, the content, and `///`.

// form is what the name of a block makes.
type form struct {
	kind boxKind
	// class is the type of a note, or the classes of a figure.
	class, title string
	// fixed is true if the name is the type, so that there is no option for it.
	fixed bool
	// prefix is the text with `{}` before a caption.
	prefix string
}

type figures struct {
	auto, prepend bool
	depth         int
}

// slash is a block before its content is read.
type slash struct {
	form
	name string
	// argument is the text after `|`, and given is true if there is a `|`.
	argument line
	given    bool
	options  settings
	attrs    *attributes
	closed   bool
	lines    []line
	// raw are the lines of the content as they are in the file, without the indent of the block.
	raw []line
}

var (
	slashLine = regexp.MustCompile(`^(/{3,}) *([\w-]+) *(?:\| *(.*?) *)?$`)
	separator = regexp.MustCompile(`[_-]+`)
	number    = regexp.MustCompile(`^(\^)?([1-9][0-9]*(?:\.[1-9][0-9]*)*)(?: +|$)`)
)

// slashForms reads the settings of one of the extensions.
func (c *config) slashForms(extension string, s settings) {
	if c.forms == nil {
		c.forms = map[string]form{}
	}
	types, _ := s["types"].([]any)
	add := func(kind boxKind) {
		for _, entry := range types {
			f := form{kind: kind, fixed: true}
			name, ok := entry.(string)
			f.class = name
			if values, isMap := entry.(map[string]any); isMap {
				name, ok = values["name"].(string)
				f.class, _ = values["class"].(string)
				if f.class == "" {
					f.class = name
				}
				f.title, _ = values["title"].(string)
			}
			if f.title == "" {
				f.title = titled(f.class)
			}
			if ok {
				c.forms[strings.ToLower(name)] = f
			}
		}
	}
	switch extension {
	case "admonition":
		c.forms["admonition"] = form{kind: noteBox}
		if s["types"] == nil {
			for _, name := range strings.Fields("note attention caution danger error tip hint warning important") {
				types = append(types, name)
			}
		}
		add(noteBox)
	case "details":
		c.forms["details"] = form{kind: detailsBox}
		add(detailsBox)
	case "tab":
		c.forms["tab"] = form{kind: tabsBox}
	case "definition":
		c.forms["define"] = form{kind: definitionsBox}
	case "html":
		c.forms["html"] = form{kind: partBox}
		custom, _ := s["custom"].([]any)
		c.htmlModes = map[string]string{}
		for _, entry := range custom {
			if values, ok := entry.(map[string]any); ok {
				tag, _ := values["tag"].(string)
				c.htmlModes[tag], _ = values["mode"].(string)
			}
		}
	case "caption":
		c.figures = figures{auto: s.flag("auto", true), prepend: s.flag("prepend", false), depth: s.number("auto_level", 0)}
		if s["types"] == nil {
			c.forms["caption"] = form{kind: figureBox}
			c.forms["figure-caption"] = form{kind: figureBox, prefix: "Figure {}."}
			c.forms["table-caption"] = form{kind: figureBox, prefix: "Table {}."}
		}
		for _, entry := range types {
			f := form{kind: figureBox}
			name, _ := entry.(string)
			if values, ok := entry.(map[string]any); ok {
				name, _ = values["name"].(string)
				f.prefix, _ = values["prefix"].(string)
				f.class, _ = values["classes"].(string)
			}
			c.forms[strings.ToLower(name)] = f
		}
	}
}

// titled makes `Some Type` of `some-type`.
func titled(name string) string {
	last := ' '
	return strings.Map(func(r rune) rune {
		start := !unicode.IsLetter(last)
		last = r
		if start {
			return unicode.ToUpper(r)
		}
		return unicode.ToLower(r)
	}, separator.ReplaceAllString(name, " "))
}

// slashes replaces each block with one line that has a part. The lines after its start can have less indent than the
// start, but not less than the list or the note that has the block in it.
func (b *builder) slashes(lines []line) []line {
	if len(b.forms) == 0 || !bytes.Contains(b.src, []byte("///")) {
		return lines
	}
	var result []line
	for i := 0; i < len(lines); i++ {
		made, next := b.slashAt(lines, i)
		if made == nil {
			if result != nil {
				result = append(result, lines[i])
			}
			continue
		}
		if result == nil {
			result = append(make([]line, 0, len(lines)), lines[:i]...)
		}
		l := lines[i]
		result = append(result, line{start: l.start, end: l.start + b.indent(l) + 3, part: made})
		i = next - 1
	}
	if result == nil {
		return lines
	}
	return result
}

func (b *builder) slashAt(lines []line, i int) (*part, int) {
	l := lines[i]
	if l.part != nil || l.blank() {
		return nil, 0
	}
	indent := b.indent(l)
	base := indent / 4 * 4
	t := b.text(l)[indent:]
	if !bytes.HasPrefix(t, []byte("///")) {
		return nil, 0
	}
	m := slashLine.FindSubmatchIndex(t)
	if m == nil {
		return nil, 0
	}
	name := strings.ToLower(string(t[m[4]:m[5]]))
	form, ok := b.forms[name]
	if !ok {
		return nil, 0
	}
	s := &slash{form: form, name: name, given: m[6] >= 0}
	if s.given {
		s.argument = line{start: l.start + indent + m[6], end: l.start + indent + m[7]}
	}

	inside := func(l line) line {
		if !l.blank() {
			l.start += min(base, b.indent(l))
		}
		return b.tidy(l)
	}
	end := i + 1
	for ; end < len(lines); end++ {
		l := lines[end]
		if l.part != nil || l.blank() {
			continue
		}
		if l = inside(l); b.indent(l) < 4 && isSlashEnd(b.text(l), m[3]-m[2]) {
			s.closed = true
			break
		}
		if b.indent(lines[end]) < base {
			break
		}
	}
	body := make([]line, 0, end-i-1)
	for _, l := range lines[i+1 : end] {
		body = append(body, inside(l))
	}
	count := 0
	for count < len(body) && !body[count].blank() && body[count].part == nil && b.indent(body[count]) >= 4 {
		count++
	}
	if fault := s.read(b, body[:count]); fault != "" {
		if base == 0 {
			b.issue(b.lineOf(l.start), "Correct the block %s: %s.", name, fault)
		}
		return nil, 0
	}
	s.lines = body[count:]
	made := &part{kind: slashPart, slash: s, first: b.lineAt(l.start)}
	made.last = len(b.lines) - 1
	if s.closed {
		made.last = b.lineAt(lines[end].start)
		end++
	} else if end < len(lines) {
		made.last = b.lineAt(lines[end].start) - 1
	}
	if len(s.lines) > 0 {
		from, to := b.lineAt(s.lines[0].start), made.last+1
		if s.closed {
			to--
		}
		if from < to {
			taken := s.lines[0].start - b.lines[from].start
			s.raw = slices.Clone(b.lines[from:to])
			for i := range s.raw {
				l := &s.raw[i]
				l.start += min(taken, l.end-l.start)
			}
		}
	}
	return made, end
}

func (p *page) lineAt(at int) int {
	return max(sort.Search(len(p.lines), func(i int) bool { return p.lines[i].start > at })-1, 0)
}

func isSlashEnd(t []byte, length int) bool {
	t = bytes.Trim(t, " ")
	return len(t) == length && len(bytes.Trim(t, "/")) == 0
}

var slashOptions = map[boxKind]string{
	noteBox: "attrs type", detailsBox: "attrs type open", tabsBox: "attrs new select", partBox: "attrs markdown",
	definitionsBox: "attrs", figureBox: "attrs",
}

// read reads the options. It gives a text if there is a fault, because then the block is only text, as in PyMdown.
func (s *slash) read(b *builder, lines []line) string {
	switch {
	case s.argument.blank() && (s.kind == tabsBox || s.kind == partBox):
		return "write a text after `|`"
	case !s.argument.blank() && s.kind == definitionsBox:
		return "it has no text after `|`"
	}
	if s.kind == partBox {
		if tag, _, ok := selector(string(b.text(s.argument)), true); !ok || tag == "" {
			return "write the element as `name#id.class[key=value]`"
		}
	}
	if len(lines) == 0 {
		return ""
	}
	var source []byte
	common := b.indent(lines[0])
	for _, l := range lines {
		common = min(common, b.indent(l))
	}
	for _, l := range lines {
		source = append(append(source, b.src[l.start+common:l.end]...), '\n')
	}
	var values map[string]any
	if yaml.Unmarshal(source, &values) != nil {
		return "write the options as `name: value`, or put an empty line before the content"
	}
	s.options = values
	for name, value := range values {
		text, isText := value.(string)
		_, isFlag := value.(bool)
		switch {
		case !slices.Contains(strings.Fields(slashOptions[s.kind]), name) || name == "type" && s.fixed:
			return "it has no option `" + name + "`"
		case name == "attrs":
			all, ok := value.(map[string]any)
			if !ok {
				return "write `attrs` as a map"
			}
			s.attrs = &attributes{}
			for _, key := range sortedKeys(all) {
				text, ok := all[key].(string)
				if !ok {
					return "write `" + key + "` in `attrs` as a text"
				}
				s.attrs.set(strings.ToLower(key), text)
			}
		case name == "type" && (!isText || strings.ContainsAny(text, " \t")), name == "markdown" && !isText:
			return "write `" + name + "` as one word"
		case name != "type" && name != "markdown" && !isFlag:
			return "write `" + name + "` as true or false"
		}
	}
	return ""
}

func sortedKeys(values map[string]any) []string {
	names := make([]string, 0, len(values))
	for name := range values {
		names = append(names, name)
	}
	slices.Sort(names)
	return names
}

// original gives the lines of a part as they are in the file.
func (b *builder) original(p *part) []line {
	return slices.Clone(b.lines[p.first : p.last+1])
}

// slash makes the box for a block.
func (b *builder) slash(parent *box, l line) {
	if b.deep(parent, l) {
		parent.add(&box{kind: paragraphBox}).setText(b.page, slices.DeleteFunc(b.original(l.part), line.blank))
		return
	}
	s := l.part.slash
	if !s.closed {
		b.issue(b.lineOf(l.start), "Write the end of the block %s: a line with the same number of `/`.", s.name)
	}
	content := func(target *box) {
		b.with(noState, func() { b.chunk(target, b.slashes(s.lines)) })
	}
	switch s.kind {
	case noteBox, detailsBox:
		made := parent.add(&box{kind: s.kind, attrs: s.attrs, on: s.options.flag("open", false)})
		class := s.options.text("type", s.class)
		if made.name = tones[strings.ToLower(class)]; made.name == "" {
			made.name = "info"
		}
		if made.attrs != nil && slices.Contains(made.attrs.classes, "inline") {
			made.side = "start"
			if slices.Contains(made.attrs.classes, "end") {
				made.side = "end"
			}
			made.attrs.classes = slices.DeleteFunc(made.attrs.classes, func(c string) bool { return c == "inline" || c == "end" })
		}
		title := s.argument
		// A heading is not possible in a title, so its marks go away.
		if rest := bytes.TrimLeft(b.text(title), "#"); len(rest) > 0 {
			title.start = title.end - len(rest)
		}
		if !title.blank() {
			made.add(&box{kind: titleBox}).setText(b.page, []line{title})
		} else if !s.given {
			if made.title = s.title; made.title == "" {
				made.title = titled(class)
			}
		}
		content(made)
	case tabsBox:
		made := b.tab(parent, s.options.flag("new", false), s.options.flag("select", false))
		made.add(&box{kind: titleBox}).setText(b.page, []line{s.argument})
		content(made)
	case partBox:
		b.slashHTML(parent, s)
	case definitionsBox:
		inner := &box{kind: rootBox, depth: parent.depth}
		content(inner)
		list := parent.add(&box{kind: definitionsBox, attrs: s.attrs})
		for child := inner.first(); child != nil; child = inner.first() {
			switch child.kind {
			case listBox:
				for item := child.first(); item != nil; item = child.first() {
					item.kind = definitionBox
					list.add(item)
				}
				inner.RemoveChild(inner, child)
			case paragraphBox:
				child.kind = termBox
				list.add(child)
			default:
				list.add(&box{kind: termBox}).add(child)
			}
		}
	case figureBox:
		b.caption(parent, s, content)
	}
}

// tab adds a tab to the group before it, or starts a new group.
func (b *builder) tab(parent *box, fresh, selected bool) *box {
	group := parent.last()
	if group == nil || group.kind != tabsBox || fresh {
		fresh = true
		b.groupCount++
		group = parent.add(&box{kind: tabsBox, number: b.groupCount})
	}
	made := &box{kind: tabBox, on: fresh || selected}
	if made.on {
		for tab := group.first(); tab != nil; tab, _ = tab.NextSibling().(*box) {
			tab.on = false
		}
	}
	return group.add(made)
}

func (b *builder) slashHTML(parent *box, s *slash) {
	name, attrs, _ := selector(string(b.text(s.argument)), true)
	attrs = attrs.merge(orEmpty(s.attrs))
	attrs.raw = true
	made := &part{kind: elementPart, tag: name, attrs: attrs, lines: s.lines, mode: spanMode}
	mode := s.options.text("markdown", "auto")
	if mode == "auto" && b.htmlModes[name] != "" {
		mode = b.htmlModes[name]
	}
	switch {
	case mode == "raw", mode == "auto" && (closedTags[name] || name == "code"):
		made.text = b.rawText(s.raw)
	case mode == "html":
		if len(s.raw) > 0 {
			made.pieces = []piece{{start: s.raw[0].start, end: max(s.raw[0].start, s.raw[len(s.raw)-1].end)}}
		}
	case mode == "block", mode == "auto" && blockTags[name] && !spanTags[name]:
		made.mode = blockMode
	}
	if made.text != "" || made.pieces != nil {
		made.lines = nil
	}
	at := s.argument
	at.part = made
	b.element(parent, at)
}

func orEmpty(a *attributes) *attributes {
	if a == nil {
		return &attributes{}
	}
	return a
}

// rawText joins lines that keep their text. It takes only the indent that all lines have.
func (b *builder) rawText(all []line) string {
	common := 4
	for _, l := range all {
		if !l.blank() {
			common = min(common, b.indent(l))
		}
	}
	var text strings.Builder
	for i, l := range all {
		if i > 0 {
			text.WriteByte('\n')
		}
		if !l.blank() {
			text.Write(b.src[l.start+common : l.end])
		}
	}
	return text.String()
}

// caption puts the block before it into a figure, and adds the caption.
func (b *builder) caption(parent *box, s *slash, content func(*box)) {
	argument := string(b.text(s.argument))
	prepend := b.figures.prepend
	if rest, ok := strings.CutPrefix(argument, ">"); ok {
		prepend, argument = false, strings.TrimLeft(rest, " ")
	} else if rest, ok := strings.CutPrefix(argument, "<"); ok {
		prepend, argument = true, strings.TrimLeft(rest, " ")
	}
	level, manual := 0, ""
	if m := number.FindStringSubmatch(argument); m != nil {
		argument = argument[len(m[0]):]
		if m[1] != "" {
			level, _ = strconv.Atoi(m[2])
			level = min(level, maxDepth)
		} else if len(m[2]) <= 100 {
			manual = m[2]
		}
	}
	_, attrs, ok := selector(argument, false)
	if !ok {
		b.issue(b.lineOf(s.argument.start), "Correct the block %s: write `#id.class` or a number after `|`.", s.name)
		attrs = &attributes{}
	}
	attrs = attrs.merge(orEmpty(s.attrs))
	attrs.classes = append(strings.Fields(s.class), attrs.classes...)

	figure := parent.last()
	if figure == nil || !figure.isFigure() || figure.hasCaption() {
		before := figure
		figure = parent.add(&box{kind: figureBox})
		if before != nil {
			parent.RemoveChild(parent, before)
			figure.add(before)
		}
	}
	figure.attrs = figure.attrs.merge(attrs)
	if s.prefix != "" {
		figure.name, figure.level, figure.title = s.name, level, manual
		b.numbered = true
	}
	made := &box{kind: captionBox, depth: figure.depth + 1}
	if first := figure.FirstChild(); prepend && first != nil {
		figure.InsertBefore(figure, first, made)
	} else {
		figure.add(made)
	}
	content(made)
}

func (b *box) isFigure() bool {
	return b.kind == figureBox || b.kind == partBox && b.part.kind == elementPart && b.part.tag == "figure"
}

func (b *box) hasCaption() bool {
	for child := b.first(); child != nil; child, _ = child.NextSibling().(*box) {
		if child.kind == captionBox || child.kind == partBox && child.part.kind == elementPart && child.part.tag == "figcaption" {
			return true
		}
	}
	return false
}

// numberFigures gives each figure its id, and its caption the number. Each type counts for itself, and a figure in a
// figure of the same type has one more level.
func (b *builder) numberFigures(root *box) {
	if !b.numbered {
		return
	}
	counters := map[string][]int{}
	depths := map[string]int{}
	var walk func(parent *box)
	walk = func(parent *box) {
		for child := parent.first(); child != nil; child, _ = child.NextSibling().(*box) {
			if child.name == "" || !child.isFigure() {
				walk(child)
				continue
			}
			kind, level := child.name, child.level
			depth := depths[kind] + level
			var own []int
			if child.title != "" {
				for _, n := range strings.Split(child.title, ".") {
					value, _ := strconv.Atoi(n)
					own = append(own, value)
				}
				depth = len(own) - 1
			}
			depth = min(depth, maxDepth)
			shown := b.figures.depth == 0 || depth < b.figures.depth || own != nil
			if !b.figures.auto {
				shown = own != nil || level > 0
			}
			if shown {
				counter := counters[kind]
				switch {
				case !b.figures.auto && own == nil:
					counter = slices.Repeat([]int{1}, level+1)
				case !b.figures.auto:
					counter = own
				case depth >= len(counter):
					for len(counter) <= depth {
						counter = append(counter, 1)
					}
				default:
					counter = counter[:depth+1]
					counter[depth]++
				}
				if slices.Compare(own, counter) > 0 {
					counter = own
				}
				counters[kind] = counter
				b.numberFigure(child, strings.ReplaceAll(strings.Trim(fmt.Sprint(counter), "[]"), " ", "."))
			}
			old := depths[kind]
			depths[kind] = depth + 1
			walk(child)
			depths[kind] = old
		}
	}
	walk(root)
}

func (b *builder) numberFigure(figure *box, text string) {
	if figure.attrs.id == "" {
		figure.attrs.id = "__" + figure.name + "_" + strings.ReplaceAll(text, ".", "_")
	}
	for child := figure.first(); child != nil; child, _ = child.NextSibling().(*box) {
		if child.kind == captionBox {
			child.title = strings.ReplaceAll(b.forms[figure.name].prefix, "{}", text)
		}
	}
}

// selector reads `name#id.class[key=value]`, as in CSS.
func selector(text string, named bool) (name string, a *attributes, ok bool) {
	a = &attributes{}
	word := func() string {
		i := 0
		for i < len(text) && (isWord(text[i]) || text[i] == '-' || text[i] >= 0x80 || text[i] == '\\' && i+1 < len(text)) {
			if text[i] == '\\' {
				i++
			}
			i++
		}
		found := text[:i]
		text = text[i:]
		return strings.ReplaceAll(found, `\`, "")
	}
	text = strings.TrimSpace(text)
	if named {
		if name = strings.ToLower(word()); name == "" || !isLetter(name[0]) {
			return "", a, false
		}
	}
	for text != "" {
		mark := text[0]
		text = text[1:]
		switch mark {
		case '#', '.':
			found := word()
			if found == "" || mark == '#' && a.id != "" {
				return "", a, false
			}
			if mark == '#' {
				a.id = found
			} else {
				a.classes = append(a.classes, found)
			}
		case '[':
			for {
				text = strings.TrimLeft(text, " ")
				if rest, ok := strings.CutPrefix(text, "]"); ok {
					text = rest
					break
				}
				key := strings.ToLower(word())
				if key == "" {
					return "", a, false
				}
				value := key
				if rest, ok := strings.CutPrefix(strings.TrimLeft(text, " "), "="); ok {
					text = strings.TrimLeft(rest, " ")
					if text != "" && (text[0] == '"' || text[0] == '\'') {
						end := strings.IndexByte(text[1:], text[0])
						if end < 0 {
							return "", a, false
						}
						value, text = text[1:1+end], text[end+2:]
					} else {
						value = word()
					}
				}
				if key == "class" {
					a.classes = append(a.classes, strings.Fields(value)...)
				} else {
					a.set(key, value)
				}
			}
		default:
			return "", a, false
		}
	}
	return name, a, true
}
