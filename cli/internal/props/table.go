package props

import (
	"html"
	"strings"
)

// Tables gives the site its Props hook. The table uses the same columns and
// breakpoints as the Nodaic table in the Markdown compiler.
func Tables(components string) func(file, name string) (string, error) {
	return func(file, name string) (string, error) {
		rows, err := Read(components, file, name)
		if err != nil {
			return "", err
		}
		return table(name, rows), nil
	}
}

func table(name string, rows []Property) string {
	var b strings.Builder
	label := html.EscapeString(name)
	b.WriteString(`<div class="docs-props" role="group" tabindex="0" aria-label="` + label + `"><div class="nd-table nd"><table><caption>` + label + `</caption><thead><tr>`)
	b.WriteString(`<th scope="col">Name</th><th scope="col">Type</th><th scope="col">Default</th><th scope="col">Use</th></tr></thead><tbody>`)
	for _, row := range rows {
		required := ""
		if row.Required {
			required = ` <span class="docs-required">required</span>`
		}
		b.WriteString(`<tr><th scope="row"><code>` + html.EscapeString(row.Name) + `</code>` + required + `</th><td><code>`)
		b.WriteString(html.EscapeString(row.Type) + `</code></td><td>`)
		if row.Initial == "" {
			b.WriteString("–")
		} else {
			b.WriteString("<code>" + html.EscapeString(row.Initial) + "</code>")
		}
		b.WriteString(`</td><td>`)
		for i, part := range strings.Split(row.Comment, "`") {
			if i%2 == 1 {
				b.WriteString("<code>" + html.EscapeString(part) + "</code>")
			} else {
				b.WriteString(html.EscapeString(part))
			}
		}
		b.WriteString("</td></tr>")
	}
	b.WriteString("</tbody></table></div></div>")
	return b.String()
}
