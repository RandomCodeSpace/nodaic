package markdown

import (
	"bytes"
	"cmp"
	"html"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/yuin/goldmark/ast"
	"golang.org/x/text/unicode/norm"
)

// writer makes the HTML and the text for the search.
type writer struct {
	*page
	out  bytes.Buffer
	text bytes.Buffer
	// open has the tags of raw HTML. The first ones, up to floor, belong to parents of this block.
	open  []openTag
	floor int
	// dropped is the element whose content goes away. The lengths are from before it.
	dropped           string
	outMark, textMark int
	// contents are the places for the list of headings.
	contents []int
	entries  []Heading
	words    *matcher
	taskText string
}

func (p *page) render(root ast.Node) {
	w := &writer{page: p}
	w.words = p.matcher()
	if first, ok := root.FirstChild().(*box); ok {
		p.inlineAttributes(first)
		w.children(first)
		w.closeTo(0)
		w.writeFootnotes()
	}
	w.HTML = w.withContents()
	w.Page.Text = strings.TrimSpace(w.text.String())
}

func (w *writer) html(text string) { w.out.WriteString(text) }

// space divides two words in the text for the search.
func (w *writer) space() {
	if b := w.text.Bytes(); len(b) > 0 && b[len(b)-1] != '\n' {
		w.text.WriteByte('\n')
	}
}

func (w *writer) attribute(name, value string) {
	w.html(" " + name + `="`)
	w.escape(value)
	w.html(`"`)
}

func escaped(text string) string {
	var w writer
	w.escape(text)
	return w.out.String()
}

func (w *writer) escape(text string) {
	start := 0
	for i := range len(text) {
		code := ""
		switch text[i] {
		case '&':
			code = "&amp;"
		case '<':
			code = "&lt;"
		case '>':
			code = "&gt;"
		case '"':
			code = "&quot;"
		case 0:
			code = "\ufffd"
		default:
			continue
		}
		w.html(text[start:i])
		w.html(code)
		start = i + 1
	}
	w.html(text[start:])
}

// plain writes a text without marks to the page and to the search.
func (w *writer) plain(text string) {
	w.escape(text)
	w.text.WriteString(text)
}

func (w *writer) drop(name string) {
	w.dropped, w.outMark, w.textMark = name, w.out.Len(), w.text.Len()
}

func (w *writer) undrop() {
	w.dropped = ""
	w.out.Truncate(w.outMark)
	w.text.Truncate(w.textMark)
	for len(w.contents) > 0 && w.contents[len(w.contents)-1] > w.outMark {
		w.contents = w.contents[:len(w.contents)-1]
	}
}

// closeTo closes the tags of raw HTML that a part of the page left open.
func (w *writer) closeTo(count int) {
	if w.dropped != "" {
		w.undrop()
	}
	for len(w.open) > count {
		w.closeLast()
	}
}

// inside writes the content of a block. Raw HTML in it cannot close a tag from outside.
func (w *writer) inside(work func()) {
	floor, dropped, outMark, textMark := w.floor, w.dropped, w.outMark, w.textMark
	w.floor, w.dropped = len(w.open), ""
	work()
	w.closeTo(w.floor)
	w.floor, w.dropped, w.outMark, w.textMark = floor, dropped, outMark, textMark
}

func (w *writer) children(b *box) {
	for child := b.first(); child != nil; child, _ = child.NextSibling().(*box) {
		w.block(child)
	}
}

// place finds the line of the file for a message about this block.
func (b *box) place(p *page) func() int {
	return func() int {
		for n := b; n != nil; n = n.first() {
			if len(n.lines) > 0 {
				return p.lineOf(n.lines[0].start)
			}
		}
		return p.first + 1
	}
}

const chevron = `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" class="nd-icon nd">` +
	`<path d="M6 4l4 4-4 4"></path></svg>`

func (w *writer) block(b *box) {
	if w.dropped != "" && b.kind != partBox && b.kind != textBox {
		// Only raw HTML can have the end tag.
		return
	}
	line := b.place(w.page)
	// element writes an element with the attributes of the block and its content.
	element := func(name string, content func()) {
		w.start(name, b.attrs, line)
		w.html(">")
		w.inside(content)
		w.html("</" + name + ">\n")
		w.space()
	}
	all := func() { w.children(b) }
	switch b.kind {
	case paragraphBox:
		if w.alone(b) {
			return
		}
		if b.attrs == nil && hasBlockTag(b) {
			w.inline(b)
			w.space()
			return
		}
		start := w.out.Len()
		w.start("p", b.attrs, line)
		w.html(">")
		body := w.out.Len()
		w.inside(func() { w.inline(b) })
		if w.out.Len() == body && b.attrs == nil {
			w.out.Truncate(start)
			return
		}
		w.html("</p>\n")
		w.space()
	case textBox:
		w.task()
		if b.PreviousSibling() != nil && w.out.Len() > 0 && w.out.Bytes()[w.out.Len()-1] != '\n' {
			w.html("\n")
		}
		count := len(w.open)
		w.inline(b)
		w.closeInline(count)
		w.space()
	case headingBox:
		w.heading(b, line)
	case listBox:
		name := "ul"
		if b.on {
			name = "ol"
			if b.level != 1 {
				b.attrs = b.attrs.merge(&attributes{pairs: []pair{{"start", strconv.Itoa(b.level)}}})
			}
		}
		element(name, func() { w.html("\n"); all() })
	case itemBox:
		w.start("li", b.attrs, line)
		w.html(">")
		w.inside(func() {
			if b.task {
				w.taskText = `<input aria-label="Task" type="checkbox"`
				if b.on {
					w.taskText += ` checked=""`
				}
				w.taskText += ` disabled=""/>`
			}
			all()
			if b.title != "" {
				w.html(`<a href="#` + b.title + `" aria-label="Back to the code">↩</a>`)
			}
		})
		w.html("</li>\n")
		w.space()
	case quoteBox:
		element("blockquote", func() { w.html("\n"); all() })
	case ruleBox:
		w.html("<hr/>\n")
	case codeBox:
		w.indented(b)
	case mathBox:
		w.formula(b.title)
	case tocBox:
		w.contents = append(w.contents, w.out.Len())
	case noteBox:
		w.html("<div")
		w.withClass("nd-note nd-flow nd", b.attrs, line)
		if b.side != "" {
			w.attribute("data-side", b.side)
		}
		w.attribute("data-tone", b.name)
		w.html(">")
		w.title(b, `<strong class="nd-note-title nd">`, "</strong>")
		w.inside(all)
		w.html("</div>\n")
		w.space()
	case detailsBox:
		w.html("<details")
		w.withClass("nd-disclosure nd", b.attrs, line)
		if b.on {
			w.html(` open=""`)
		}
		w.html("><summary>" + chevron)
		if first := b.first(); b.title == "" && (first == nil || first.kind != titleBox) {
			// A browser has this name too.
			b.title = "Details"
		}
		w.title(b, "<span>", "</span>")
		w.html(`</summary><div class="nd-disclosure-body nd-flow">`)
		w.inside(all)
		w.html("</div></details>\n")
		w.space()
	case titleBox:
	case tabsBox:
		w.tabs(b)
	case tableBox:
		w.table(b)
	case definitionsBox:
		w.definitions(b, line)
	case termBox:
		element("dt", func() { w.inline(b); all() })
	case definitionBox:
		element("dd", all)
	case partBox:
		w.part(b, line)
	case criticBox:
		element(b.name, func() { w.html("\n"); all() })
	case figureBox:
		element("figure", all)
	case captionBox:
		element("figcaption", func() {
			if b.title != "" {
				w.taskText = `<span class="docs-caption">` + html.EscapeString(b.title) + "</span> "
				if first := b.first(); first == nil || first.kind != paragraphBox {
					w.html("<p>")
					w.task()
					w.html("</p>")
				}
			}
			all()
		})
	case footnotesBox:
	}
}

func (w *writer) withClass(class string, a *attributes, line func() int) {
	if a == nil {
		w.attribute("class", class)
		return
	}
	copy := *a
	copy.classes = append([]string{class}, a.classes...)
	w.attributes("div", &copy, line)
}

func (w *writer) task() {
	if w.taskText != "" {
		w.html(w.taskText)
		w.taskText = ""
	}
}

func (w *writer) title(b *box, start, end string) {
	first := b.first()
	if first == nil || first.kind != titleBox {
		if b.title != "" {
			w.html(start)
			w.plain(b.title)
			w.html(end)
			w.space()
		}
		return
	}
	w.html(start)
	w.inside(func() { w.inline(first) })
	w.html(end)
	w.space()
}

// closeInline closes the tags that belong to a line of text. A tag for a block can go on after it.
func (w *writer) closeInline(count int) {
	if w.dropped != "" {
		w.undrop()
	}
	for len(w.open) > count && !w.open[len(w.open)-1].block {
		w.closeLast()
	}
}

func hasBlockTag(b *box) bool {
	for n := b.FirstChild(); n != nil; n = n.NextSibling() {
		if s, ok := n.(*span); ok && s.kind == rawSpan {
			if t, ok := scanTag(s.text, 0, true); ok && blockTags[t.name] {
				return true
			}
		}
	}
	return false
}

// alone writes a paragraph that has only a link, if a hook knows the link.
func (w *writer) alone(b *box) bool {
	link, ok := b.FirstChild().(*span)
	if w.hooks.Block == nil || !ok || link.kind != linkSpan || link.NextSibling() != nil {
		return false
	}
	from, text := w.out.Len(), w.text.Len()
	w.inline(link)
	title := strings.TrimSpace(string(w.text.Bytes()[text:]))
	w.closeTo(w.floor)
	w.out.Truncate(from)
	w.text.Truncate(text)
	html, ok, err := w.hooks.Block(decode(link.name), title)
	if err != nil {
		w.issue(w.lineOf(link.at), "%s", err)
	}
	if ok && err == nil {
		w.html(html + "\n")
		w.plainText(title)
	}
	return ok && err == nil
}

func (w *writer) plainText(text string) {
	w.text.WriteString(text)
	w.space()
}

func (w *writer) heading(b *box, line func() int) {
	level := min(b.level+w.baseLevel-1, 6)
	// The id needs the text, so write the content first and take it out again.
	from, text := w.out.Len(), w.text.Len()
	w.inside(func() { w.inline(b) })
	content := bytes.Clone(bytes.TrimSpace(w.out.Bytes()[from:]))
	title := strings.Join(strings.Fields(string(w.text.Bytes()[text:])), " ")
	w.out.Truncate(from)
	id := ""
	if b.attrs != nil {
		id = b.attrs.id
	}
	if id == "" {
		id = w.unique(w.slug(title))
		b.attrs = b.attrs.merge(&attributes{id: id})
	}
	name := "h" + strconv.Itoa(level)
	w.start(name, b.attrs, line)
	w.html(">")
	w.out.Write(content)
	if w.permalink != "" {
		w.html(`<a class="docs-permalink"`)
		w.attribute("href", "#"+id)
		if w.permalinkTitle != "" {
			w.attribute("title", w.permalinkTitle)
		}
		w.html(">")
		w.escape(decode(w.permalink))
		w.html("</a>")
	}
	w.html("</" + name + ">\n")
	w.space()
	if label, ok := b.attrs.get("data-toc-label"); ok && label != "" {
		title = label
	}
	if level == 1 {
		if w.Title == "" {
			w.Title = title
		}
		w.HasTitle = true
	}
	entry := Heading{ID: id, Title: title, Level: level}
	w.Headings = append(w.Headings, entry)
	if level >= w.tocTop && level <= w.tocBottom {
		w.entries = append(w.entries, entry)
	}
}

// slug makes an id from a title, as the function `slugify` of the site does.
func (p *page) slug(title string) string {
	if p.unicodeIDs {
		title = norm.NFC.String(title)
		if !p.keepCase {
			title = strings.ToLower(title)
		}
		return strings.ReplaceAll(strings.TrimSpace(strings.Map(func(r rune) rune {
			if r == ' ' || r == '-' || r == '_' || unicode.IsLetter(r) || unicode.IsNumber(r) {
				return r
			}
			return -1
		}, title)), " ", p.separator)
	}
	var b strings.Builder
	gap := false
	for _, r := range strings.TrimSpace(ascii(title)) {
		if r == ' ' || strings.ContainsRune(p.separator, r) {
			gap = true
			continue
		}
		if gap {
			b.WriteString(p.separator)
			gap = false
		}
		b.WriteRune(r)
	}
	if gap {
		b.WriteString(p.separator)
	}
	return b.String()
}

// ascii keeps letters, digits, `_`, `-` and spaces. An accent goes away, but its letter stays.
func ascii(title string) string {
	if !isASCII(title) {
		title = norm.NFKD.String(title)
	}
	return strings.Map(func(r rune) rune {
		if r < 128 && (isWord(byte(r)) || r == '-' || r == ' ') {
			return unicode.ToLower(r)
		}
		return -1
	}, title)
}

func isASCII(text string) bool {
	for i := range len(text) {
		if text[i] >= 128 {
			return false
		}
	}
	return true
}

// unique adds `_1`, `_2` and so on to an id that is not free.
func (p *page) unique(id string) string {
	if id == "" || p.usedIDs[id] {
		base, count := id, 0
		if i := strings.LastIndexByte(id, '_'); i >= 0 {
			if n, err := strconv.Atoi(id[i+1:]); err == nil && n >= 0 && n < 1<<30 && id[i+1] != '+' {
				base, count = id[:i], n
			}
		}
		if p.idCounts == nil {
			p.idCounts = map[string]int{}
		}
		// All numbers up to this one are used, if the search started before them.
		if known := p.idCounts[base]; count <= known {
			count = known
		}
		from := count
		for count++; p.usedIDs[base+"_"+strconv.Itoa(count)]; count++ {
		}
		if from <= p.idCounts[base] {
			p.idCounts[base] = count
		}
		id = base + "_" + strconv.Itoa(count)
	}
	p.use(id)
	return id
}

func (w *writer) withContents() string {
	if len(w.contents) == 0 {
		return w.out.String()
	}
	var list writer
	list.page = &page{config: w.config}
	list.html(`<nav class="docs-contents" aria-label="`)
	list.escape(cmp.Or(w.tocTitle, "Contents"))
	list.html(`">`)
	if w.tocTitle != "" {
		list.html("<strong>")
		list.escape(w.tocTitle)
		list.html("</strong>")
	}
	var levels []int
	for _, h := range w.entries {
		for len(levels) > 1 && h.Level < levels[len(levels)-1] && h.Level <= levels[len(levels)-2] {
			list.html("</li></ul>")
			levels = levels[:len(levels)-1]
		}
		if len(levels) == 0 || h.Level > levels[len(levels)-1] {
			list.html("<ul>")
			levels = append(levels, h.Level)
		} else {
			list.html("</li>")
			levels[len(levels)-1] = h.Level
		}
		list.html("<li><a")
		list.attribute("href", "#"+h.ID)
		list.html(">")
		list.escape(h.Title)
		list.html("</a>")
	}
	for range levels {
		list.html("</li></ul>")
	}
	list.html("</nav>\n")
	source := w.out.Bytes()
	var result bytes.Buffer
	at := 0
	// Many lists of many headings are no page that a person wants.
	for _, place := range w.contents[:min(len(w.contents), 8)] {
		result.Write(source[at:place])
		result.Write(list.out.Bytes())
		at = place
	}
	result.Write(source[at:])
	return result.String()
}

func (w *writer) indented(b *box) {
	lines := b.lines
	for len(lines) > 0 && lines[len(lines)-1].blank() {
		lines = lines[:len(lines)-1]
	}
	var text strings.Builder
	for i, l := range lines {
		if i > 0 {
			text.WriteByte('\n')
		}
		text.Write(w.src[l.start:l.end])
	}
	at := 1
	if len(lines) > 0 {
		at = w.lineOf(lines[0].start)
	}
	w.code(CodeBlock{Text: strings.TrimRight(text.String(), " \n")}, nil, at)
}

func (w *writer) code(block CodeBlock, a *attributes, line int) {
	from := w.out.Len()
	plain := func() {
		w.out.Truncate(from)
		w.html(`<div class="docs-code"`)
		if a != nil && a.id != "" {
			w.attribute("id", a.id)
		}
		w.html(`><pre tabindex="0"><code>`)
		w.escape(block.Text)
		w.html("</code></pre></div>\n")
	}
	switch {
	case w.math && block.Language == "math":
		w.formula("\n" + block.Text + "\n")
		return
	case block.Language == "mermaid" && w.hooks.Diagram != nil:
		html, err := w.hooks.Diagram(block.Text)
		if err != nil {
			w.issue(line, "%s", err)
			plain()
		} else {
			w.html(html + "\n")
		}
	case w.hooks.Code != nil:
		if block.Numbers == 0 && w.numberLines {
			block.Numbers = 1
		}
		block.Numbers = max(block.Numbers, 0)
		html, err := w.hooks.Code(block)
		if err != nil {
			w.issue(line, "%s", err)
			plain()
		} else {
			w.html(html + "\n")
		}
	default:
		plain()
	}
	if block.Title != "" {
		w.plainText(block.Title)
	}
	w.plainText(block.Text)
}

func (w *writer) formula(text string) {
	w.html(`<div class="arithmatex">`)
	w.plain(`\[` + text + `\]`)
	w.html("</div>\n")
	w.space()
}

// tabs writes radio inputs. Each input is before its label and its part, so CSS alone can show the selected part,
// and the names are next to the parts if the page has no CSS or is on paper.
func (w *writer) tabs(b *box) {
	group := "docs:tabs" + strconv.Itoa(b.number)
	w.html(`<div class="nd-tabs docs-tabs nd" role="group" aria-label="Tabs">`)
	number := 0
	for tab := b.first(); tab != nil; tab, _ = tab.NextSibling().(*box) {
		number++
		id := group + "-" + strconv.Itoa(number)
		w.html(`<input type="radio"`)
		w.attribute("id", id)
		w.attribute("name", group)
		if tab.on {
			w.html(` checked=""`)
		}
		w.html(`/>`)
		if first := tab.first(); first != nil && first.kind == titleBox {
			w.title(tab, `<label class="nd-tab nd" for="`+id+`">`, "</label>")
		} else {
			w.html(`<label class="nd-tab nd" for="` + id + `">` + strconv.Itoa(number) + "</label>")
		}
		w.html(`<div class="nd-tab-panel nd-flow">`)
		w.inside(func() { w.children(tab) })
		w.html("</div>")
	}
	w.html("</div>\n")
	w.space()
}

func (w *writer) table(b *box) {
	w.html(tableStart + "<table>" + noCaption + "<thead>")
	for row := b.first(); row != nil; row, _ = row.NextSibling().(*box) {
		w.html("<tr>")
		first := true
		for cell := row.first(); cell != nil; cell, _ = cell.NextSibling().(*box) {
			name, scope := "td", ""
			if row.on {
				name, scope = "th", "col"
			} else if first {
				name, scope = "th", "row"
			}
			first = false
			w.html("<" + name)
			if scope != "" {
				w.attribute("scope", scope)
			}
			if cell.on {
				w.html(` data-numeric="true"`)
			}
			w.attributes(name, cell.attrs, cell.place(w.page))
			w.html(">")
			w.inside(func() { w.inline(cell) })
			w.html("</" + name + ">")
			w.space()
		}
		w.html("</tr>")
		if row.on {
			w.html("</thead><tbody>")
		}
	}
	w.html("</tbody></table></div>\n")
}

func (w *writer) definitions(b *box, line func() int) {
	w.html("<dl")
	w.withClass("nd-description-list nd", b.attrs, line)
	w.html(` data-orientation="vertical">`)
	open, value := false, false
	for child := b.first(); child != nil; child, _ = child.NextSibling().(*box) {
		if child.kind == termBox && value || !open {
			if open {
				w.html("</div>")
			}
			w.html("<div>")
			open, value = true, false
		}
		value = value || child.kind == definitionBox
		w.block(child)
	}
	if open {
		w.html("</div>")
	}
	w.html("</dl>\n")
}

// part writes a fence, raw HTML, or an element with Markdown in it.
func (w *writer) part(b *box, line func() int) {
	switch b.part.kind {
	case fencePart:
		if w.annotated(b) {
			return
		}
		w.code(b.part.code, b.part.attrs, w.number(b.part.first))
	case rawPart:
		w.inside(func() { w.pieces(b.part.pieces) })
		w.html("\n")
	case elementPart:
		name := b.part.tag
		if droppedTags[name] {
			w.issue(line(), "The element %s is not possible in a page. It is removed.", name)
			return
		}
		if !allowedTags[name] {
			w.issue(line(), "The element %s is not possible in a page. Only its text stays.", name)
			w.inside(func() { w.children(b) })
			return
		}
		framed, caption := false, false
		if name == "table" && len(b.part.lines) > 0 {
			if framed, caption = head(w.src[b.part.lines[0].start:]); framed {
				w.html(tableStart)
			}
		}
		w.start(name, b.attrs, line)
		if voidTags[name] {
			w.html("/>\n")
			return
		}
		w.html(">")
		if framed && !caption {
			w.html(noCaption)
		}
		if b.part.mode == blockMode {
			w.html("\n")
		}
		w.inside(func() {
			w.plain(b.part.text)
			w.pieces(b.part.pieces)
			w.children(b)
		})
		w.html("</" + name + ">\n")
		if framed {
			w.html("</div>\n")
		}
		w.space()
	}
}

func (w *writer) pieces(pieces []piece) {
	for _, piece := range pieces {
		if piece.part != nil {
			w.code(piece.part.code, piece.part.attrs, w.number(piece.part.first))
			continue
		}
		at := piece.start
		for at < piece.end {
			next := bytes.IndexByte(w.src[at:piece.end], '<')
			if next < 0 {
				next = piece.end - at
			}
			w.entities(w.src[at : at+next])
			if at += next; at == piece.end {
				break
			}
			if bytes.HasPrefix(w.src[at:piece.end], []byte("<!--")) {
				if end := bytes.Index(w.src[at:piece.end], []byte("-->")); end >= 0 {
					at += end + 3
					continue
				}
			}
			if t, ok := scanTag(w.src[:piece.end], at, false); ok {
				w.tag(w.src, t, func() int { return w.lineOf(t.start) })
				at = t.end
				continue
			}
			w.plain("<")
			at++
		}
	}
}

// entities writes a text in which `&copy;` is a sign.
func (w *writer) entities(t []byte) {
	for len(t) > 0 {
		i := bytes.IndexByte(t, '&')
		if i < 0 {
			w.plain(string(t))
			return
		}
		w.plain(string(t[:i]))
		t = t[i:]
		if n := entity(t); n > 0 {
			w.out.Write(t[:n])
			w.text.WriteString(html.UnescapeString(string(t[:n])))
			t = t[n:]
		} else {
			w.plain("&")
			t = t[1:]
		}
	}
}

// entity gives the length of `&name;` or `&#123;`, or 0.
func entity(t []byte) int {
	i := 1
	if i < len(t) && t[i] == '#' {
		i++
	}
	start := i
	for i < len(t) && i < 40 && (isLetter(t[i]) || t[i] >= '0' && t[i] <= '9') {
		i++
	}
	if i == start || i >= len(t) || t[i] != ';' {
		return 0
	}
	return i + 1
}

// referenceID is the id of the place in the text that has the footnote, counted from 1.
func referenceID(name string, count int) string {
	if count > 1 {
		return "fnref" + strconv.Itoa(count) + ":" + name
	}
	return "fnref:" + name
}

// writeFootnotes writes the footnotes in the order of their definitions, as Python-Markdown does.
func (w *writer) writeFootnotes() {
	for i, note := range w.noteOrder {
		number := strconv.Itoa(i + 1)
		// The ids are those of Python-Markdown, because an author can link to them.
		w.html("<aside")
		w.attribute("id", "fn:"+note.name)
		w.IDs = append(w.IDs, "fn:"+note.name)
		w.html(">" + number + ". ")
		w.inside(func() { w.children(note) })
		if note.refs == 0 {
			w.issue(note.place(w.page)(), "Reference the footnote [^%s] or remove it.", note.name)
		}
		for n := 1; n <= min(note.refs, 50); n++ {
			w.html("<a")
			w.attribute("href", "#"+referenceID(note.name, n))
			w.html(` aria-label="Back to the text">↩</a>`)
		}
		w.html("</aside>\n")
		w.space()
	}
}

// inlineAttributes finds `{…}` after an element in a text, before the ids of the headings are made.
func (p *page) inlineAttributes(b ast.Node) {
	if !p.attrs || bytes.IndexByte(p.src, '{') < 0 {
		return
	}
	for n := b.FirstChild(); n != nil; n = n.NextSibling() {
		if s, ok := n.(*span); ok && s.kind != charSpan && s.kind != rawSpan && s.kind != markSpan && s.kind != noteSpan {
			p.attributesAfter(s)
		}
		p.inlineAttributes(n)
	}
}

func (p *page) attributesAfter(s *span) {
	first, ok := s.NextSibling().(*ast.Text)
	if !ok || p.src[first.Segment.Start] != '{' || first.Segment.Len() == 0 {
		return
	}
	// The text can have many nodes, because each mark divides it.
	end := first.Segment.Stop
	last := first
	for !last.SoftLineBreak() && !last.HardLineBreak() {
		next, ok := last.NextSibling().(*ast.Text)
		if !ok || next.Segment.Start != end {
			break
		}
		last, end = next, next.Segment.Stop
	}
	text := p.src[first.Segment.Start:end]
	start := listStart(text)
	if start < 0 {
		return
	}
	a, stop := scanAttributes(text[start:])
	if stop += start; stop >= len(text) || text[stop] != '}' {
		return
	}
	s.attrs = a
	if a.id != "" {
		p.use(a.id)
	}
	cut := first.Segment.Start + stop + 1
	for n := first; n != nil; {
		if n.Segment.Stop <= cut && n != last {
			next, _ := n.NextSibling().(*ast.Text)
			n.Parent().RemoveChild(n.Parent(), n)
			n = next
			continue
		}
		n.Segment = n.Segment.WithStart(min(cut, n.Segment.Stop))
		break
	}
}

func (w *writer) inline(parent ast.Node) {
	if b, ok := parent.(*box); !ok || b.kind == paragraphBox {
		w.task()
	}
	for node := parent.FirstChild(); node != nil; node = node.NextSibling() {
		switch n := node.(type) {
		case *ast.Text:
			// Two nodes with one text must be one again, because a sign such as `-->` can be in both.
			start, end := n.Segment.Start, n.Segment.Stop
			last := n
			for !last.SoftLineBreak() && !last.HardLineBreak() {
				next, ok := last.NextSibling().(*ast.Text)
				if !ok || next.Segment.Start != end {
					break
				}
				last, end = next, next.Segment.Stop
			}
			w.words.write(w, w.words.smarten(w.src[start:end], n, last))
			switch {
			case last.HardLineBreak() && !(end < len(w.src) && w.src[end] == '\\'):
				w.html("<br/>\n")
				w.text.WriteByte('\n')
			case last.HardLineBreak(), last.SoftLineBreak():
				if last.HardLineBreak() {
					w.plain(`\`)
				}
				if w.breaks {
					w.html("<br/>")
				}
				w.html("\n")
				w.text.WriteByte(' ')
			}
			node = last
		case *span:
			w.span(n)
		}
	}
}

func (w *writer) span(n *span) {
	if w.dropped != "" && n.kind != rawSpan {
		return
	}
	line := func() int { return w.lineOf(n.at) }
	element := func(name string, content func()) {
		w.start(name, n.attrs, line)
		w.html(">")
		content()
		w.html("</" + name + ">")
	}
	switch n.kind {
	case charSpan:
		w.plain(string(n.text))
	case codeSpan:
		text := strings.ReplaceAll(string(n.text), "\n", " ")
		element("code", func() {
			if n.name != "" && w.hooks.InlineCode != nil {
				html, err := w.hooks.InlineCode(n.name, text)
				if err == nil {
					w.html(html)
					w.text.WriteString(text)
					return
				}
				w.issue(line(), "%s", err)
			}
			w.plain(text)
		})
	case linkSpan, autoSpan:
		w.html("<a")
		mail := n.kind == autoSpan && strings.HasPrefix(n.name, "mailto:")
		if address, ok := n.name, true; ok {
			if !mail {
				address, ok = w.address(decode(n.name), false, false, line)
			}
			if ok {
				w.attribute("href", strings.ReplaceAll(address, " ", "%20"))
			}
		}
		if n.kind == linkSpan && n.title != "" {
			w.attribute("title", decode(n.title))
		}
		w.attributes("a", n.attrs, line)
		w.html(">")
		if n.kind == autoSpan {
			w.entities([]byte(n.title))
		} else {
			w.inside(func() { w.inline(n) })
		}
		w.html("</a>")
	case imageSpan:
		address, ok := w.address(decode(n.name), true, false, line)
		w.html("<img")
		if ok {
			w.attribute("src", strings.ReplaceAll(address, " ", "%20"))
		}
		alt := decode(strings.ReplaceAll(string(n.text), "\n", " "))
		w.attribute("alt", alt)
		if n.title != "" {
			w.attribute("title", decode(n.title))
		}
		w.scheme(n.name)
		w.attributes("img", n.attrs, line)
		if n.attrs == nil {
			w.html(` loading="lazy"`)
		} else if _, own := n.attrs.get("loading"); !own {
			w.html(` loading="lazy"`)
		}
		w.html("/>")
	case elementSpan:
		element(n.name, func() { w.inside(func() { w.inline(n) }) })
	case rawSpan:
		if t, ok := scanTag(n.text, 0, true); ok {
			w.tag(n.text, t, line)
		}
	case noteSpan:
		note := w.notes[n.name]
		note.refs++
		number := strconv.Itoa(note.number)
		id := referenceID(n.name, note.refs)
		w.html("<sup><a")
		w.attribute("href", "#fn:"+n.name)
		w.attribute("id", id)
		w.IDs = append(w.IDs, id)
		w.html(">" + number + "</a></sup>")
	case progressSpan:
		// The parts are spans, because a bar is in a paragraph.
		w.html("<span")
		w.withClass("docs-progress", n.attrs, line)
		w.html(">")
		label := n.title
		if label == "" {
			label = "Progress"
		} else {
			w.plain(label)
		}
		w.html(`<span class="nd-progress nd" role="progressbar"`)
		w.attribute("aria-label", label)
		w.html(` aria-valuemin="0" aria-valuemax="100" aria-valuenow="` + n.name + `" data-tone="info">` +
			`<svg class="nd-progress-bar nd" aria-hidden="true" focusable="false" width="` + n.name + `%" height="100%"></svg></span></span>`)
	case keysSpan:
		w.html(`<span class="docs-keys">`)
		for i, key := range n.parts {
			if i > 0 {
				w.plain(w.keySeparator)
			}
			w.html(`<kbd class="nd-kbd nd">`)
			w.plain(key)
			w.html("</kbd>")
		}
		w.html("</span>")
	case mathSpan:
		w.html("<span")
		w.withClass("arithmatex", n.attrs, line)
		w.html(">")
		w.plain(`\(` + string(n.text) + `\)`)
		w.html("</span>")
	case iconSpan:
		if n.attrs != nil || n.name != "" {
			w.html("<span")
			w.withClass("docs-icon", n.attrs, line)
			w.html(">")
		}
		w.html(n.name)
		w.plain(string(n.text))
		if n.attrs != nil || n.name != "" {
			w.html("</span>")
		}
	case commentSpan:
		if w.criticMode == "view" {
			w.html(`<span class="docs-comment">`)
			w.plain(strings.TrimSpace(strings.ReplaceAll(string(n.text), "\n", " ")))
			w.html("</span>")
		}
	}
}

// matcher finds abbreviations and smart symbols in a text.
type matcher struct {
	// start says which characters can start a match.
	start   [256]bool
	names   map[byte][]string
	titles  map[string]string
	symbols map[string]bool
	smarty  *smarty
}

func (p *page) matcher() *matcher {
	m := &matcher{symbols: p.symbols, titles: p.glossary, smarty: p.smarty}
	if len(p.abbrs) > 0 {
		m.titles = map[string]string{}
		for name, title := range p.glossary {
			m.titles[name] = title
		}
		for name, title := range p.abbrs {
			m.titles[name] = title
		}
	}
	if len(m.titles) > 0 {
		m.names = map[byte][]string{}
		for name, title := range m.titles {
			if name != "" && title != "" {
				m.names[name[0]] = append(m.names[name[0]], name)
				m.start[name[0]] = true
			}
		}
		for _, names := range m.names {
			slices.SortFunc(names, func(a, b string) int { return cmp.Or(len(b)-len(a), strings.Compare(a, b)) })
		}
	}
	if len(p.symbols) > 0 {
		for _, c := range "(+=c<-0123456789" {
			m.start[c] = true
		}
	}
	m.start['&'] = true
	return m
}

func (m *matcher) write(w *writer, t []byte) {
	done := 0
	for i := 0; i < len(t); i++ {
		if !m.start[t[i]] {
			continue
		}
		if t[i] == '&' {
			if n := entity(t[i:]); n > 0 {
				w.plain(string(t[done:i]))
				w.entities(t[i : i+n])
				i += n - 1
				done = i + 1
			}
			continue
		}
		if name := m.name(t, i); name != "" {
			w.plain(string(t[done:i]))
			w.html("<abbr")
			w.attribute("title", decode(m.titles[name]))
			w.html(">")
			w.plain(name)
			w.html("</abbr>")
			i += len(name) - 1
			done = i + 1
			continue
		}
		if sign, small, length := m.symbol(t, i); length > 0 {
			w.plain(string(t[done:i]))
			w.plain(sign)
			if small != "" {
				w.html("<sup>")
				w.plain(small)
				w.html("</sup>")
			}
			i += length - 1
			done = i + 1
		}
	}
	w.plain(string(t[done:]))
}

func wordAt(t []byte, i int) bool {
	r, _ := utf8.DecodeRune(t[i:])
	return unicode.IsLetter(r) || unicode.IsNumber(r) || r == '_'
}

func wordBefore(t []byte, i int) bool {
	r, _ := utf8.DecodeLastRune(t[:i])
	return i > 0 && (unicode.IsLetter(r) || unicode.IsNumber(r) || r == '_')
}

func (m *matcher) name(t []byte, i int) string {
	names := m.names[t[i]]
	if len(names) == 0 || wordBefore(t, i) {
		return ""
	}
	for _, name := range names {
		if end := i + len(name); end <= len(t) && string(t[i:end]) == name && (end == len(t) || !wordAt(t, end)) {
			return name
		}
	}
	return ""
}

var signs = []struct{ text, sign, option string }{
	{"(tm)", "™", "trademark"}, {"(c)", "©", "copyright"}, {"(r)", "®", "registered"}, {"+/-", "±", "plusminus"},
	{"=/=", "≠", "notequal"}, {"<-->", "↔", "arrows"}, {"<--", "←", "arrows"}, {"-->", "→", "arrows"},
	{"c/o", "℅", "care_of"},
}

var fractions = map[string]string{
	"1/4": "¼", "1/2": "½", "3/4": "¾", "1/3": "⅓", "2/3": "⅔", "1/5": "⅕", "2/5": "⅖", "3/5": "⅗", "4/5": "⅘",
	"1/6": "⅙", "5/6": "⅚", "1/8": "⅛", "3/8": "⅜", "5/8": "⅝", "7/8": "⅞",
}

var ordinal = regexp.MustCompile(`^(?:[1-9][0-9]*)?(?:1[123]th|1st|2nd|3rd|[04-9]th)`)

func (m *matcher) symbol(t []byte, i int) (sign, small string, length int) {
	if len(m.symbols) == 0 {
		return "", "", 0
	}
	rest := t[i:]
	if rest[0] < '0' || rest[0] > '9' {
		for _, s := range signs {
			if !m.symbols[s.option] || !bytes.HasPrefix(rest, []byte(s.text)) {
				continue
			}
			n := len(s.text)
			switch s.text {
			case "-->":
				if i > 0 && t[i-1] == '-' {
					continue
				}
			case "<--":
				if n < len(rest) && rest[n] == '-' {
					continue
				}
			case "c/o":
				if wordBefore(t, i) || n < len(rest) && wordAt(rest, n) {
					continue
				}
			}
			return s.sign, "", n
		}
		return "", "", 0
	}
	if wordBefore(t, i) {
		return "", "", 0
	}
	if m.symbols["fractions"] && len(rest) >= 3 && fractions[string(rest[:3])] != "" {
		joined := i > 0 && strings.IndexByte("/.,:", t[i-1]) >= 0
		if len(rest) > 3 {
			joined = joined || isWord(rest[3]) || rest[3] == '/' ||
				len(rest) > 4 && strings.IndexByte(".,:", rest[3]) >= 0 && isWord(rest[4])
		}
		if !joined {
			return fractions[string(rest[:3])], "", 3
		}
	}
	if m.symbols["ordinal_numbers"] {
		if found := ordinal.Find(rest[:min(len(rest), 24)]); found != nil && (len(found) == len(rest) || !wordAt(rest, len(found))) {
			digits := string(found[:len(found)-2])
			teen := strings.HasSuffix(digits, "11") || strings.HasSuffix(digits, "12") || strings.HasSuffix(digits, "13")
			if ending := string(found[len(found)-2:]); !teen || ending == "th" {
				return digits, ending, len(found)
			}
		}
	}
	return "", "", 0
}
