package examples

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/evanw/esbuild/pkg/api"
)

// pnpm makes junctions, because a normal user of Windows cannot make symbolic links. A package finds its own packages
// beside its real folder.
func TestJunction(t *testing.T) {
	root := t.TempDir()
	store := filepath.Join(root, "node_modules", ".pnpm", "first@1.0.0", "node_modules")
	for name, text := range map[string]string{"first": "export { word } from 'second'", "second": "export const word = 'found'"} {
		if err := os.MkdirAll(filepath.Join(store, name), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(store, name, "index.js"), []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	link := filepath.Join(root, "node_modules", "first")
	if out, err := exec.Command("cmd", "/c", "mklink", "/J", link, filepath.Join(store, "first")).CombinedOutput(); err != nil {
		t.Fatalf("%v: %s", err, out)
	}
	result := api.Build(api.BuildOptions{
		AbsWorkingDir: root, Bundle: true, LogLevel: api.LogLevelSilent,
		Stdin: &api.StdinOptions{Contents: "import { word } from 'first'; console.log(word)", ResolveDir: root},
	})
	if err := fault(result.Errors); err != nil {
		t.Fatal(err)
	}
	if text := string(result.OutputFiles[0].Contents); !strings.Contains(text, "found") {
		t.Fatal(text)
	}
}
