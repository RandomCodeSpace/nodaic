package props

import (
	"fmt"
	"strings"
)

// Text gives the rows as a Markdown list, for a program that writes code.
func Text(rows []Property) string {
	var out strings.Builder
	for _, row := range rows {
		fmt.Fprintf(&out, "- `%s` (`%s`", row.Name, row.Type)
		if row.Required {
			out.WriteString(", required")
		}
		if row.Initial != "" {
			fmt.Fprintf(&out, ", default `%s`", row.Initial)
		}
		out.WriteString(")")
		if row.Comment != "" {
			out.WriteString(": " + row.Comment)
		}
		out.WriteString("\n")
	}
	return out.String()
}
