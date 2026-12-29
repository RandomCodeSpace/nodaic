package markdown

import (
	"bytes"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/yuin/goldmark/ast"
)

// smarty is the extension of Python-Markdown for the signs of good typography.
type smarty struct {
	quotes, angles, dashes, dots bool
	signs                        map[string]string
}

func newSmarty(s settings) *smarty {
	made := &smarty{
		quotes: s.flag("smart_quotes", true), angles: s.flag("smart_angled_quotes", false),
		dashes: s.flag("smart_dashes", true), dots: s.flag("smart_ellipses", true),
		signs: map[string]string{
			"mdash": "—", "ndash": "–", "ellipsis": "…", "left-angle-quote": "«", "right-angle-quote": "»",
			"left-single-quote": "‘", "right-single-quote": "’", "left-double-quote": "“", "right-double-quote": "”",
		},
	}
	for name, sign := range s.pairs("substitutions") {
		made.signs[name] = decode(sign)
	}
	return made
}

// at gives the sign for the text at i, and the length of that text. As in Python-Markdown, t is the text between two
// elements, so the elements themselves have no effect. `tail` is true if t has only quotes and is between an
// element and the end.
func (s *smarty) at(t []byte, i int, tail bool) (string, int) {
	c := t[i]
	run := 1
	for c != '"' && c != '\'' && i+run < len(t) && t[i+run] == c {
		run++
	}
	alone := i == 0 || t[i-1] != c
	switch c {
	case '-':
		if s.dashes && alone && run == 3 {
			return s.signs["mdash"], 3
		}
		if s.dashes && alone && run == 2 {
			return s.signs["ndash"], 2
		}
		return "", run
	case '.':
		if s.dots && alone && run == 3 {
			return s.signs["ellipsis"], 3
		}
		return "", run
	case '<', '>':
		if s.angles && run >= 2 {
			if c == '<' {
				return s.signs["left-angle-quote"], 2
			}
			return s.signs["right-angle-quote"], 2
		}
		return "", run
	}
	if !s.quotes {
		return "", 1
	}

	left, right := s.signs["left-double-quote"], s.signs["right-double-quote"]
	other, otherLeft, otherRight := byte('\''), s.signs["left-single-quote"], s.signs["right-single-quote"]
	if c == '\'' {
		left, right, other, otherLeft, otherRight = otherLeft, otherRight, '"', left, right
	}
	before, _ := utf8.DecodeLastRune(t[:i])
	after, _ := utf8.DecodeRune(t[i+1:])
	word := func(r rune) bool { return unicode.IsLetter(r) || unicode.IsNumber(r) || r == '_' }
	// closes is true after a sign that a quote can close.
	closes := i > 0 && !unicode.IsSpace(before) && !strings.ContainsRune("[{(-", before)
	starts := i > 0 && (unicode.IsSpace(before) || before == '–' || before == '—' || before == '-' && i > 1 && t[i-2] == '-')

	// Quotes that are alone after an element close it, for example in `"*text*"`.
	if tail {
		return right, 1
	}
	if i == 0 && len(t) > 1 && t[1] < 0x80 && !word(after) && !isSpace(t[1]) {
		if second, _ := utf8.DecodeRune(t[2:]); len(t) == 2 || !word(second) {
			return right, 1
		}
	}
	if i+1 < len(t) && t[i+1] == other {
		if next, _ := utf8.DecodeRune(t[i+2:]); word(next) {
			return left + otherLeft, 2
		}
		if closes {
			return right + otherRight, 2
		}
	}
	if c == '\'' {
		digits := i+3 < len(t) && t[i+1] >= '0' && t[i+1] <= '9' && t[i+2] >= '0' && t[i+2] <= '9' && t[i+3] == 's'
		if digits && !word(before) {
			return right, 1
		}
		if starts && word(after) {
			return left, 1
		}
		plural := after == 's' && (i+2 == len(t) || !wordAt(t, i+2))
		if closes && (after < '0' || after > '9') || plural || i+1 < len(t) && unicode.IsSpace(after) {
			return right, 1
		}
		return left, 1
	}
	if starts && word(after) {
		return left, 1
	}
	if closes || i+1 < len(t) && unicode.IsSpace(after) {
		return right, 1
	}
	return left, 1
}

// smarten gives a text its signs. The text is between two nodes.
func (m *matcher) smarten(t []byte, first, last *ast.Text) []byte {
	if m.smarty == nil || !bytes.ContainsAny(t, `"'-.<>`) {
		return t
	}
	// A line of the text ends a node, but not the text of Python-Markdown.
	before, lineBefore := first.PreviousSibling().(*ast.Text)
	tail := first.PreviousSibling() != nil && !lineBefore && (last.NextSibling() == nil || last.HardLineBreak()) &&
		len(bytes.Trim(t, `"'`)) == 0
	around := make([]byte, 0, len(t)+2)
	from := 0
	if lineBefore && (before.SoftLineBreak() || before.HardLineBreak()) {
		around, from = append(around, '\n'), 1
	}
	around = append(around, t...)
	to := len(around)
	if last.SoftLineBreak() || last.HardLineBreak() {
		around = append(around, '\n')
	}
	result := make([]byte, 0, len(t)+16)
	for i := from; i < to; i++ {
		if strings.IndexByte(`"'-.<>`, around[i]) < 0 {
			result = append(result, around[i])
			continue
		}
		if _, _, length := m.symbol(around[:to], i); length > 0 {
			result = append(result, around[i:i+length]...)
			i += length - 1
			continue
		}
		sign, length := m.smarty.at(around, i, tail)
		if sign == "" {
			result = append(result, around[i:i+length]...)
		} else {
			result = append(result, sign...)
		}
		i += length - 1
	}
	return result
}
