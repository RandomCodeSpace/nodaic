package markdown

import (
	"bytes"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"
)

// This file has the notes of Material in a block of code: `# (1)!` in a comment, and a list with numbers after the
// block. The script of Material makes a popup of them. Here, a link goes to the entry of the list, and one goes back.

// place is where a note is in the text of the code, counted in runes.
type place struct{ note, at int }

const commentStart = `(?:#+|//+|--+|;+|%+|<!--|/\*+|\{#|\(\*+|\{/\*|'|REM)`

var (
	// A mark with `!` takes the place of its comment.
	fullMark = regexp.MustCompile(`(?:^|\s)` + commentStart + `\s*\((\d{1,3})\)!\s*(?:-->|\*+/\}?|#\}|\*+\))?`)
	halfMark = regexp.MustCompile(`\((\d{1,3})\)`)
	comment  = regexp.MustCompile(`(?:^|\s)` + commentStart + `(?:\s|\()`)
)

// annotations takes the marks out of a text. It leaves a mark that has no entry in the list.
func annotations(text string, entries int) (string, []place) {
	var places []place
	var out strings.Builder
	count := 0
	write := func(text string) {
		out.WriteString(text)
		count += utf8.RuneCountInString(text)
	}
	for i, line := range strings.Split(text, "\n") {
		if i > 0 {
			write("\n")
		}
		add := func(digits string) bool {
			n, _ := strconv.Atoi(digits)
			if n < 1 || n > entries {
				return false
			}
			places = append(places, place{n, count})
			return true
		}
		if !strings.Contains(line, "(") {
			write(line)
			continue
		}
		if m := fullMark.FindStringSubmatchIndex(line); m != nil {
			if n, _ := strconv.Atoi(line[m[2]:m[3]]); n >= 1 && n <= entries {
				before, after := line[:m[0]], line[m[1]:]
				if strings.TrimSpace(after) == "" {
					before, after = strings.TrimRight(before, " \t"), ""
				} else if m[0] > 0 || isSpace(line[0]) {
					before += line[m[0] : m[0]+1]
				}
				if strings.TrimSpace(before) == "" {
					before = line[:len(line)-len(strings.TrimLeft(line, " \t"))]
				}
				write(before)
				add(line[m[2]:m[3]])
				write(after)
				continue
			}
		}
		at := 0
		if start := comment.FindStringIndex(line); start != nil {
			for _, m := range halfMark.FindAllStringSubmatchIndex(line[start[0]:], -1) {
				from := start[0] + m[0]
				write(line[at:from])
				at = from
				if add(line[start[0]+m[2] : start[0]+m[3]]) {
					at = start[0] + m[1]
				}
			}
		}
		write(line[at:])
	}
	return out.String(), places
}

// annotated writes a fence with its notes. It gives false if there are none.
func (w *writer) annotated(b *box) bool {
	code, attrs := b.part.code, b.part.attrs
	list, ok := b.NextSibling().(*box)
	if !ok || list.kind != listBox || !list.on || code.Language == "mermaid" ||
		!w.annotate && (attrs == nil || !slices.Contains(attrs.classes, "annotate")) {
		return false
	}
	text, places := annotations(code.Text, list.ChildCount())
	if len(places) == 0 {
		return false
	}
	code.Text = text
	from, textFrom, issues := w.out.Len(), w.text.Len(), len(w.Issues)
	w.code(code, attrs, w.number(b.part.first))
	w.annotations++
	prefix := "docs:code" + strconv.Itoa(w.annotations) + "-"
	var items []*box
	for item := list.first(); item != nil; item, _ = item.NextSibling().(*box) {
		items = append(items, item)
	}
	links := make([]string, len(places))
	used := map[int]bool{}
	for i, p := range places {
		item, note := items[p.note-1], strconv.Itoa(p.note)
		id := prefix + note
		if item.attrs != nil && item.attrs.id != "" {
			id = item.attrs.id
		}
		var link strings.Builder
		link.WriteString(`<a class="docs-annotation" href="#` + escaped(id) + `"`)
		if !used[p.note] {
			link.WriteString(` id="` + prefix + "mark" + note + `"`)
		}
		used[p.note] = true
		link.WriteString(` aria-label="Note ` + note + `" data-number="` + note + `"></a>`)
		links[i] = link.String()
	}
	result, ok := insert(w.out.Bytes()[from:], places, links)
	w.out.Truncate(from)
	if !ok {
		// The hook changed the text, so the places are not known.
		w.annotations--
		w.text.Truncate(textFrom)
		w.Issues = w.Issues[:issues]
		return false
	}
	w.out.Write(result)
	for note := range used {
		item := items[note-1]
		if item.attrs == nil || item.attrs.id == "" {
			item.attrs = orEmpty(item.attrs)
			item.attrs.id = prefix + strconv.Itoa(note)
		}
		item.title = prefix + "mark" + strconv.Itoa(note)
	}
	return true
}

// insert puts the links into the HTML of the code. The place of a link counts only the text, not the tags.
func insert(source []byte, places []place, links []string) ([]byte, bool) {
	start := bytes.Index(source, []byte("<code"))
	if start < 0 {
		return nil, false
	}
	end := bytes.LastIndex(source, []byte("</code>"))
	var out bytes.Buffer
	next, count := 0, 0
	for i := start; i < end; {
		if source[i] == '<' {
			tag := bytes.IndexByte(source[i:], '>')
			if tag < 0 {
				return nil, false
			}
			i += tag + 1
			continue
		}
		if next < len(places) && places[next].at == count {
			out.Write(source[start:i])
			start = i
			for next < len(places) && places[next].at == count {
				out.WriteString(links[next])
				next++
			}
		}
		size := 1
		if source[i] == '&' {
			size = max(entity(source[i:end]), 1)
		} else if source[i] >= utf8.RuneSelf {
			_, size = utf8.DecodeRune(source[i:end])
		}
		i += size
		count++
	}
	// The last line can be in a mark, and its note too.
	end = len(bytes.TrimSuffix(source[:end], []byte("</mark>")))
	if end < start {
		return nil, false
	}
	out.Write(source[start:end])
	for ; next < len(places); next++ {
		if places[next].at != count {
			return nil, false
		}
		out.WriteString(links[next])
	}
	out.Write(source[end:])
	return append(bytes.Clone(source[:bytes.Index(source, []byte("<code"))]), out.Bytes()...), true
}
