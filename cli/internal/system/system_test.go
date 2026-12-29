package system

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"github.com/RandomCodeSpace/nodaic/cli/internal/site"
)

const packages = "../../../packages"

func TestAllParts(t *testing.T) {
	folder, err := filepath.Abs(packages)
	if err != nil {
		t.Fatal(err)
	}
	s, err := Read(folder, nil)
	if err != nil {
		t.Fatal(err)
	}
	for name, want := range map[string]string{
		"Button": "@nodaic/ui", "SearchIcon": "@nodaic/ui", "useGraphWords": "@nodaic/graph", "Graph": "@nodaic/graph",
		"layoutGraph": "@nodaic/graph/layout", "Mermaid": "@nodaic/graph/mermaid", "DataTable": "@nodaic/table",
		"DateRangePicker": "@nodaic/dates", "Composer": "@nodaic/chat", "ChatTranslation": "@nodaic/chat",
	} {
		if pack, _, ok := s.Part(name); !ok || pack.Name != want {
			t.Errorf("%s is in %q", name, pack.Name)
		}
	}
	// Each icon of the source is there.
	source, err := os.ReadFile(filepath.Join(folder, "ui/src/components/icons.tsx"))
	if err != nil {
		t.Fatal(err)
	}
	for _, found := range regexp.MustCompile(`export const (\w+Icon)`).FindAllSubmatch(source, -1) {
		if _, part, ok := s.Part(string(found[1])); !ok || part.Kind != "icon" {
			t.Errorf("the icon %s is missing", found[1])
		}
	}
	for other, same := range Same {
		if _, _, ok := s.Part(other); ok {
			t.Errorf("Nodaic has a part %s, so it needs no other name", other)
		}
		for _, name := range regexp.MustCompile(`\b[A-Z]\w+`).FindAllString(same, -1) {
			if _, _, ok := s.Part(name); !ok {
				t.Errorf("%s: Nodaic has no %s", other, name)
			}
		}
	}
	for _, token := range s.Tokens {
		if token.Value == "" && (token.Looks[0] == "" || token.Looks[2] == "") {
			t.Errorf("%s is not in both looks: %v", token.Name, token.Looks)
		}
		if strings.Contains(strings.Join(token.Looks[:], " "), "light-dark") {
			t.Errorf("%s: %v", token.Name, token.Looks)
		}
	}
}

func TestSchemes(t *testing.T) {
	for value, want := range map[string][2]string{
		"#fff":                   {"#fff", "#fff"},
		"light-dark(#fff, #000)": {"#fff", "#000"},
		"0 1px light-dark(#a, #b), 0 2px light-dark(rgb(1, 2, 3), #d) x": {"0 1px #a, 0 2px rgb(1, 2, 3) x", "0 1px #b, 0 2px #d x"},
		"light-dark(#a": {"#a", "#a"},
	} {
		if light, dark := schemes(value); light != want[0] || dark != want[1] {
			t.Errorf("%q: %q %q", value, light, dark)
		}
	}
}

func TestPageOf(t *testing.T) {
	pages := []site.Text{
		{Path: "looks", Text: "import { Button, Card, Tag } from '@nodaic/ui'"},
		{Path: "button", Text: "\nButtonProps:\n- `size`"},
		{Path: "card", Text: "import { Card } from '@nodaic/ui'"},
	}
	for name, want := range map[string]string{"Button": "button", "Card": "card", "Tag": "looks", "Other": ""} {
		if page := pageOf(name, "@nodaic/ui", pages); page != want {
			t.Errorf("%s: %q", name, page)
		}
	}
}
