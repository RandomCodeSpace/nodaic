package props

import (
	"fmt"
	"strings"
)

// A group keeps its source text. Delimiters in strings, function bodies and
// parameter lists cannot split a property or an argument of an outer type.
type token struct {
	text         string
	offset, line int
	comment      string
	inner        tokens
}

type tokens []token

func (ts tokens) at(i int) string {
	if i < 0 || i >= len(ts) {
		return ""
	}
	return ts[i].text
}
func (ts tokens) head() string { return ts.at(0) }
func (ts tokens) group(i int, mark byte) bool {
	return i < len(ts) && ts[i].text[0] == mark
}

type scanner struct {
	file, src string
	pos, line int
}

func (s *scanner) fail(line int, msg string) {
	panic(parseError{fmt.Errorf("%s:%d: %s", s.file, line, msg)})
}

// Only syntax errors cross the parser boundary. Programming errors propagate.
type parseError struct{ error }

func catch(err *error) {
	if v := recover(); v != nil {
		if e, ok := v.(parseError); ok {
			*err = e.error
		} else {
			panic(v)
		}
	}
}

func word(c byte) bool {
	return c == '_' || c == '$' || 'a' <= c && c <= 'z' || 'A' <= c && c <= 'Z' || '0' <= c && c <= '9' || c >= 128
}

func (s *scanner) quoted(end byte, depth int) {
	line := s.line
	inClass := false
	for s.pos < len(s.src) {
		c := s.src[s.pos]
		s.pos++
		if c == '\\' && s.pos < len(s.src) {
			if s.src[s.pos] == '\n' {
				s.line++
			}
			s.pos++
			continue
		}
		if c == end && !inClass {
			return
		}
		if c == '\n' {
			if end != '`' {
				break
			}
			s.line++
		}
		if end == '/' {
			if c == '[' {
				inClass = true
			}
			if c == ']' {
				inClass = false
			}
		}
		if end == '`' && c == '$' && s.pos < len(s.src) && s.src[s.pos] == '{' {
			s.pos++
			s.scan('}', depth+1)
		}
	}
	s.fail(line, "Close the string or regular expression.")
}

func (s *scanner) scan(end byte, depth int) tokens {
	if depth > 128 {
		s.fail(s.line, "Reduce the nesting.")
	}
	var out tokens
	var comment string
	start := s.line
	for s.pos < len(s.src) {
		i := s.pos
		c := s.src[i]
		s.pos++
		if c == ' ' || c == '\t' || c == '\r' {
			continue
		}
		if c == '\n' {
			s.line++
			continue
		}
		if c == end && end != 0 {
			return out
		}
		t := token{line: s.line, offset: i, comment: comment}
		switch c {
		case 0, ')', '}', ']':
			s.fail(s.line, "Check the closing delimiter.")
		case '(':
			t.inner = s.scan(')', depth+1)
		case '[':
			t.inner = s.scan(']', depth+1)
		case '{':
			t.inner = s.scan('}', depth+1)
		case '\'', '"', '`':
			s.quoted(c, depth)
		case '/':
			if strings.HasPrefix(s.src[i:], "//") {
				n := strings.IndexByte(s.src[i:], '\n')
				if n < 0 {
					n = len(s.src) - i
				}
				s.pos = i + n
				comment = s.src[i+2 : s.pos]
				continue
			}
			if strings.HasPrefix(s.src[i:], "/*") {
				n := strings.Index(s.src[i+2:], "*/")
				if n < 0 {
					s.fail(s.line, "Close the comment.")
				}
				comment = s.src[i+2 : i+2+n]
				s.line += strings.Count(comment, "\n")
				s.pos = i + 4 + n
				continue
			}
			switch out.at(len(out) - 1) {
			case "", "=", ":", "?", ",", "return", "!", "=>", "|", "&", ";":
				s.quoted('/', depth)
			}
		case '=':
			if s.pos < len(s.src) && s.src[s.pos] == '>' {
				s.pos++
			}
		default:
			if word(c) {
				for s.pos < len(s.src) && word(s.src[s.pos]) {
					s.pos++
				}
			}
		}
		t.text = s.src[i:s.pos]
		out = append(out, t)
		comment = ""
	}
	if end != 0 {
		s.fail(start, "Close the group with "+string(end)+".")
	}
	return out
}

func (s *scanner) raw(ts tokens) string {
	if len(ts) == 0 {
		return ""
	}
	last := ts[len(ts)-1]
	return s.src[ts[0].offset : last.offset+len(last.text)]
}

// Split only at the current type level. Angle brackets are special in
// type expressions, but can be comparisons or JSX elsewhere.
func (s *scanner) split(ts tokens, sep string) []tokens {
	var parts []tokens
	start, depth := 0, 0
	for i, t := range ts {
		switch t.text {
		case "<":
			depth++
		case ">":
			depth--
		case sep:
			if depth == 0 {
				parts = append(parts, ts[start:i])
				start = i + 1
			}
		}
		if depth < 0 {
			s.fail(t.line, "Check the type arguments.")
		}
	}
	if depth != 0 {
		s.fail(ts[0].line, "Close the type arguments.")
	}
	if start < len(ts) {
		parts = append(parts, ts[start:])
	}
	return parts
}

func (s *scanner) afterGeneric(ts tokens) tokens {
	if ts.head() != "<" {
		return ts
	}
	depth := 0
	for i, t := range ts {
		switch t.text {
		case "<":
			depth++
		case ">":
			depth--
			if depth == 0 {
				return ts[i+1:]
			}
		}
	}
	s.fail(ts[0].line, "Close the type arguments.")
	return nil
}
