// Package props reads the properties of a React component from its TypeScript source, for a table in a page.
package props

// Property is one row of the table.
type Property struct {
	Name     string
	Type     string
	Required bool
	Initial  string
	Comment  string
}
