package markdown

import "bytes"

// table reads a table. The first two lines decide if it is one.
func (b *builder) table(parent *box, bl block) bool {
	if len(bl.lines) < 2 || bl.lines[0].part != nil || bl.lines[1].part != nil {
		return false
	}
	second := bytes.Trim(b.text(bl.lines[1]), " ")
	for _, c := range second {
		if c != '|' && c != ':' && c != '-' && c != ' ' {
			return false
		}
	}
	head := b.trim(bl.lines[0])
	t := b.text(head)
	border := len(t) > 0 && (t[0] == '|' || endsWithPipe(t))
	cells := b.cells(head, border)
	if len(cells) == 1 {
		if !border {
			return false
		}
		for _, l := range bl.lines[1:] {
			if t := bytes.Trim(b.text(l), " "); len(t) == 0 || t[0] != '|' && !endsWithPipe(t) {
				return false
			}
		}
	}
	marks := b.cells(b.trim(bl.lines[1]), border)
	if len(marks) != len(cells) {
		return false
	}
	if len(cells)*len(bl.lines) > maxCells {
		b.issue(b.lineOf(head.start), "Limit the table to %d cells, including the header.", maxCells)
		return true
	}
	numbers := make([]bool, len(cells))
	for i, m := range marks {
		mark := b.text(m)
		numbers[i] = len(mark) > 0 && mark[0] != ':' && mark[len(mark)-1] == ':'
	}
	table := parent.add(&box{kind: tableBox})
	b.row(table, cells, numbers).on = true
	for _, l := range bl.lines[2:] {
		b.row(table, b.cells(b.trim(l), border), numbers)
	}
	return true
}

func (b *builder) row(table *box, cells []line, numbers []bool) *box {
	row := table.add(&box{kind: rowBox})
	for i, number := range numbers {
		cell := row.add(&box{kind: cellBox, on: number})
		if i < len(cells) && !cells[i].blank() {
			cell.setText(b.page, []line{cells[i]})
		}
	}
	return row
}

func (b *builder) trim(l line) line {
	for l.start < l.end && b.src[l.start] == ' ' {
		l.start++
	}
	for l.end > l.start && b.src[l.end-1] == ' ' {
		l.end--
	}
	return line{start: l.start, end: l.end}
}

func endsWithPipe(t []byte) bool {
	if len(t) == 0 || t[len(t)-1] != '|' {
		return false
	}
	slashes := 0
	for i := len(t) - 2; i >= 0 && t[i] == '\\'; i-- {
		slashes++
	}
	return slashes%2 == 0
}

// cells divides a row at each `|` that is not in code and has no backslash.
func (b *builder) cells(l line, border bool) []line {
	if border {
		if !l.blank() && b.src[l.start] == '|' {
			l.start++
		}
		if endsWithPipe(b.text(l)) {
			l.end--
		}
	}
	t := b.text(l)
	spans := codeSpans(t)
	var result []line
	begin := 0
	for i := 0; i < len(t); i++ {
		for len(spans) > 0 && spans[0].end <= i {
			spans = spans[1:]
		}
		if len(spans) > 0 && i >= spans[0].open {
			i = spans[0].end - 1
			continue
		}
		switch t[i] {
		case '\\':
			i++
		case '|':
			result = append(result, b.trim(line{start: l.start + begin, end: l.start + i}))
			begin = i + 1
		}
	}
	return append(result, b.trim(line{start: l.start + begin, end: l.end}))
}
