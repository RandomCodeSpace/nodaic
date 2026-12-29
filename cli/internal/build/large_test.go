package build

import (
	"fmt"
	"math/rand/v2"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"testing"
	"time"
)

// TestLarge builds a site as large as the largest ones: 15,000 pages in folders with 10 levels, with links, notes,
// tables, code and diagrams.
//
//	NODAIC_PAGES=15000 NODAIC_SECONDS=5 go test -count=1 -v -run TestLarge ./internal/build
func TestLarge(t *testing.T) {
	count, _ := strconv.Atoi(os.Getenv("NODAIC_PAGES"))
	seconds, _ := strconv.ParseFloat(os.Getenv("NODAIC_SECONDS"), 64)
	if count == 0 {
		t.Skip("set NODAIC_PAGES")
	}
	folder := t.TempDir()
	bytes := large(t, folder, count)
	start := time.Now()
	s, err := Run(Options{File: filepath.Join(folder, "mkdocs.yml"), Strict: true, Write: true})
	if err != nil {
		if s != nil && len(s.Faults) > 0 {
			t.Error(s.Faults[0])
		}
		t.Fatal(err)
	}
	took := time.Since(start).Seconds()
	var memory runtime.MemStats
	runtime.ReadMemStats(&memory)
	t.Logf("%d pages from %d MB in %.2f s on %d cores, with %d MB of memory", len(s.Pages), bytes>>20, took, runtime.NumCPU(), memory.Sys>>20)
	if seconds > 0 && took > seconds {
		t.Errorf("The limit is %.0f s.", seconds)
	}
	if memory.Sys > 2<<30 {
		t.Error("The limit is 2 GB of memory.")
	}
}

func large(t *testing.T, folder string, count int) int {
	random := rand.New(rand.NewPCG(1, 2))
	words := strings.Fields("build run test release store user server page table look state value start end result check file folder step reader change open close first last small large")
	say := func(n int) string {
		var text []string
		for range n {
			text = append(text, words[random.IntN(len(words))])
		}
		return strings.ToUpper(text[0][:1]) + strings.Join(text, " ")[1:]
	}
	folders, level := []string{""}, []string{""}
	for range 10 {
		var next []string
		for _, parent := range level {
			for _, name := range []string{"a", "b"} {
				next = append(next, parent+words[random.IntN(len(words))]+"-"+name+"/")
			}
		}
		level = next
		folders = append(folders, level...)
	}
	names := []string{"index.md"}
	for i := 1; i < count; i++ {
		names = append(names, fmt.Sprintf("%spage-%d.md", folders[i%len(folders)], i))
	}
	total := 0
	write := func(name, text string) {
		file := filepath.Join(folder, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(file), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
		total += len(text)
	}
	write("mkdocs.yml", "site_name: Large\nmarkdown_extensions:\n  - admonition\n  - pymdownx.superfences\n")
	for i, name := range names {
		var b strings.Builder
		fmt.Fprintf(&b, "# %s %d\n\n%s.\n\n", say(3), i, say(25))
		other := strings.Repeat("../", strings.Count(name, "/")) + names[(i*7+3)%count]
		for part := range 4 {
			fmt.Fprintf(&b, "## %s %d\n\n%s. See [%s](%s) and **%s** with `code_%d`.\n\n%s.\n\n", say(3), part, say(40), say(2), other, say(2), part, say(30))
			fmt.Fprintf(&b, "- %s\n- %s\n    - %s\n- %s\n\n", say(6), say(6), say(5), say(6))
			switch part {
			case 0:
				fmt.Fprintf(&b, "!!! note \"%s\"\n    %s.\n\n    - %s\n\n", say(2), say(20), say(4))
			case 1:
				b.WriteString("| Name | Type | Use |\n| --- | --- | --- |\n")
				for row := range 6 {
					fmt.Fprintf(&b, "| `v%d` | string | %s |\n", row, say(6))
				}
				b.WriteByte('\n')
			case 2:
				b.WriteString("```python title=\"run.py\"\n")
				for step := range 3 {
					fmt.Fprintf(&b, "def step_%d(value: int) -> str:\n    \"\"\"%s\"\"\"\n    return f\"{value} %d\"\n\n", step, say(4), step)
				}
				b.WriteString("```\n\n")
			}
		}
		if i%10 == 0 {
			fmt.Fprintf(&b, "```mermaid\nflowchart LR\n  A[Read %d] --> B{Correct?}\n  B -->|yes| C[%s]\n  B -->|no| D[%s]\n  C --> E[%s]\n  D --> E\n```\n", i, say(2), say(1), say(2))
		}
		write("docs/"+name, b.String())
	}
	return total
}
