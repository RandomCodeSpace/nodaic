package mcp

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/RandomCodeSpace/nodaic/cli/internal/site"
)

func connect(t *testing.T, options Options) *mcp.ClientSession {
	t.Helper()
	a, b := mcp.NewInMemoryTransports()
	if _, err := New(options).Connect(context.Background(), a, nil); err != nil {
		t.Fatal(err)
	}
	session, err := mcp.NewClient(&mcp.Implementation{Name: "test"}, nil).Connect(context.Background(), b, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = session.Close() })
	return session
}

func call(t *testing.T, session *mcp.ClientSession, name string, args map[string]any) (string, bool) {
	t.Helper()
	result, err := session.CallTool(context.Background(), &mcp.CallToolParams{Name: name, Arguments: args})
	if err != nil {
		t.Fatal(err)
	}
	return result.Content[0].(*mcp.TextContent).Text, result.IsError
}

var pages = []site.Text{
	{Path: "components/forms/select", Title: "Select", Description: "One of some values in a list.", Headings: []string{"Properties"}, Text: "# Select\n\nOne of some values.\n\n```tsx\n# not a heading\n```\n\n## Properties\n\n- `options`\n\n### More\n\nText\n\n## End\n"},
	{Path: "dates/date-range-picker", Title: "Date range picker", Description: "Two days in a calendar.", Text: "# Date range picker\n"},
	{Path: "start", Title: "Get started", Text: "# Get started\n\nLoad the styles. Select a look.\n"},
}

func TestNodaic(t *testing.T) {
	session := connect(t, Options{Nodaic: pages, Diagram: func(text string) error {
		if text == "bad" {
			return errors.New("line 1")
		}
		return nil
	}})
	tools, err := session.ListTools(context.Background(), nil)
	if err != nil || len(tools.Tools) != 3 {
		t.Fatalf("%v %v", tools, err)
	}
	for _, tool := range tools.Tools {
		if !tool.Annotations.ReadOnlyHint {
			t.Errorf("%s must be read-only", tool.Name)
		}
	}
	for query, want := range map[string]string{
		"select a value": "nodaic/components/forms/select", "date ranges": "nodaic/dates/date-range-picker", "styles": "nodaic/start",
	} {
		answer, _ := call(t, session, "find", map[string]any{"query": query})
		if first, _, _ := strings.Cut(answer, "\n"); !strings.Contains(first, want) {
			t.Errorf("%q gives %q", query, first)
		}
	}
	answer, _ := call(t, session, "read", map[string]any{"path": "nodaic/components/forms/select", "section": "properties"})
	if answer != "## Properties\n\n- `options`\n\n### More\n\nText\n\n" {
		t.Errorf("section %q", answer)
	}
	answer, failed := call(t, session, "read", map[string]any{"path": "nodaic/select"})
	if !failed || !strings.Contains(answer, "nodaic/components/forms/select") {
		t.Errorf("a wrong path must give the near pages: %q", answer)
	}
	if answer, _ := call(t, session, "check_diagram", map[string]any{"text": "bad"}); answer != "Wrong: line 1" {
		t.Errorf("%q", answer)
	}
}

func TestSite(t *testing.T) {
	faults := []site.Fault{{File: "a.md", Line: 3, Message: "Correct the link."}}
	var broken error
	session := connect(t, Options{Nodaic: pages, Diagram: func(string) error { return nil }, Site: func() ([]site.Text, []site.Fault, error) {
		return []site.Text{{Path: "guide/deploy", Title: "Deploy", Text: "# Deploy\n\nPut it online.\n"}}, faults, broken
	}})
	if answer, _ := call(t, session, "check", nil); !strings.Contains(answer, "a.md:3: Correct the link.") {
		t.Errorf("%q", answer)
	}
	if answer, _ := call(t, session, "find", map[string]any{"query": "deploy"}); !strings.HasPrefix(answer, "- site/guide/deploy") {
		t.Errorf("%q", answer)
	}
	// A wrong site must not stop the questions about Nodaic.
	broken = errors.New("mkdocs.yml: add site_name")
	if answer, failed := call(t, session, "find", map[string]any{"query": "select"}); failed || !strings.Contains(answer, "nodaic/") {
		t.Errorf("%q", answer)
	}
	if answer, failed := call(t, session, "check", nil); !failed || !strings.Contains(answer, "add site_name") {
		t.Errorf("%q", answer)
	}
}
