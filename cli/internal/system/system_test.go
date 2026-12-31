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
		"layoutGraph": "@nodaic/graph/layout", "Mermaid": "@nodaic/graph/mermaid", "FreeChart": "@nodaic/graph/charts",
		"DataTable": "@nodaic/table", "AnswerTable": "@nodaic/table/answer", "StateCell": "@nodaic/table/cells",
		"DateRangePicker": "@nodaic/dates", "Composer": "@nodaic/chat", "Markdown": "@nodaic/chat/markdown", "ChatTranslation": "@nodaic/chat",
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

func TestUtility(t *testing.T) {
	for _, name := range strings.Fields(`text-red-500 bg-white hover:bg-sky-500/50 dark:hover:text-lg p-4 px-[3px] pt-px border border-x
		border-2 border-t-4 border-dashed rounded rounded-tl-lg rounded-full shadow shadow-md ring-2 !p-2 p-2! font-bold font-mono
		tracking-wide leading-6 uppercase underline cursor-pointer text-[#fff] outline-none from-pink-500 md:text-sm`) {
		if !utility.MatchString(name) {
			t.Errorf("%s changes the design", name)
		}
	}
	for _, name := range strings.Fields(`w-full mt-4 -mx-2 grid flex gap-4 col-span-2 md:w-1/2 max-w-sm sticky top-0 z-10 hidden text-center order-2
		self-end text-wrap border-list to-do paper page prices font-preview shadow-list bg-picture sign-in nd-own p-list`) {
		if utility.MatchString(name) {
			t.Errorf("%s changes only the layout", name)
		}
	}
}
