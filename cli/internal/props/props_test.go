package props

import (
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"testing"
)

func write(t *testing.T, dir, file, src string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(dir, file), []byte(src), 0600); err != nil {
		t.Fatal(err)
	}
}

func TestBoundary(t *testing.T) {
	base := t.TempDir()
	dir := filepath.Join(base, "src")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	write(t, base, "private.ts", "export type Secret = 'one' | 'two';")
	files := []string{"../private.ts", "."}
	imports := []string{"../private.ts", "./", "./missing.ts"}
	if err := os.Symlink("../private.ts", filepath.Join(dir, "alias.ts")); err == nil {
		files = append(files, "alias.ts")
		imports = append(imports, "./alias.ts")
	} else if runtime.GOOS != "windows" {
		// Only on Windows, a normal user cannot make a link.
		t.Fatal(err)
	}
	for _, file := range files {
		if _, err := Read(dir, file, "Secret"); err == nil {
			t.Error(file)
		}
	}
	for _, file := range imports {
		write(t, dir, "card.tsx", "\nimport type {Secret} from '"+file+"';\ninterface Props { hidden: Secret; }")
		rows, err := Read(dir, "card.tsx", "Props")
		if err == nil || !strings.Contains(err.Error(), "card.tsx:2:") || len(rows) > 0 {
			t.Errorf("%s: %v, %v", file, rows, err)
		}
	}
}

func TestRead(t *testing.T) {
	dir := t.TempDir()
	write(t, dir, "a.ts", `export interface Base { "x"?: boolean; y?: number; z?: number; }
 export type Color = 'red' | 'green';`)
	write(t, dir, "b.ts", `export type {Base, Color as Tone} from './a.ts';`)
	write(t, dir, "demo.tsx", `
 import type {Base, Tone as Color} from './b.ts';
 type A = Readonly<Required<Omit<Base, "y" | 'z'>>> & {
  /** First line.
   * Next line. */
  tone?: Color | undefined;
  callback: (value: Map<string, boolean>) => void;
 };
 type DemoProps = A | (Partial<A> & { extra: string });
 export const Demo = ({ x = false, tone = fn('a,b', {x: 0}) }: DemoProps) => null;
 throw Error("Do not run this file");`)
	got, err := Read(dir, filepath.Join(dir, "demo.tsx"), "DemoProps")
	want := []Property{
		{Name: "x", Type: "boolean", Initial: "false"},
		{Name: "tone", Type: "'red' | 'green'", Initial: "fn('a,b', {x: 0})", Comment: "First line. Next line."},
		{Name: "callback", Type: "(value: Map<string, boolean>) => void"},
		{Name: "extra", Type: "string"},
	}
	if err != nil || !slices.Equal(got, want) {
		t.Fatalf("%+v: %v", got, err)
	}
}

// A generic type shows what the reference gives to it.
func TestGeneric(t *testing.T) {
	dir := t.TempDir()
	write(t, dir, "value.ts", `export type Value<T> = { value: T | null; initial?: never } | { value?: never; initial?: T };
export type Read<Row, Cell> = (row: Row) => Cell | null;`)
	write(t, dir, "demo.ts", `import type { Value, Read } from './value.ts';
type Tone = 'a' | 'b';
interface Item<Key extends string = string> { key: Key; T: 'T' }
type Keys<C> = keyof C;
type Props<Row, const Columns extends readonly Item[] = readonly Item<'x'>[]> = Omit<Item, 'T'> & Value<Tone> & {
  columns: Columns;
  sort?: Keys<Columns>;
  onSort?: (key: Item['key'], other: Columns['key']) => void;
  read?: Read<Row, string> | Read<Row, number>;
  title: Exclude<ReactNode, boolean | null | undefined>;
} & ({ sort?: never } | { read?: never }) & { gone?: never } & (Row extends 'a' ? { b: 1 } : unknown)`)
	got, err := Read(dir, "demo.ts", "Props")
	want := []Property{
		{Name: "key", Type: "string", Required: true},
		{Name: "value", Type: "'a' | 'b' | null"},
		{Name: "initial", Type: "'a' | 'b'"},
		{Name: "columns", Type: "readonly Item<'x'>[]", Required: true},
		{Name: "sort", Type: "Keys<Columns>"},
		{Name: "onSort", Type: "(key: string, other: Columns['key']) => void"},
		{Name: "read", Type: "((row: Row) => string | null) | ((row: Row) => number | null)"},
		{Name: "title", Type: "ReactNode", Required: true},
	}
	if err != nil || !slices.Equal(got, want) {
		t.Fatalf("%+v: %v", got, err)
	}
}

func TestTidy(t *testing.T) {
	for _, test := range [][3]string{
		{"undefined | string | undefined", "", "string"}, {"boolean | false | undefined", "", "boolean"},
		{"() => void | (() => void) | undefined", "", "() => void | (() => void) | undefined"},
		{"((id: string) => void) | undefined", "", "(id: string) => void"}, {"'a|b' | (1 | undefined)[] | undefined", "", "'a|b' | (1 | undefined)[]"},
		{"undefined", "", "undefined"}, {"NodesOf<A>", "The nodes. @shown readonly Node[]", "readonly Node[]"},
	} {
		row := Property{Type: test[0], Comment: test[1]}
		if tidy(&row); row.Type != test[2] || strings.Contains(row.Comment, "@") {
			t.Errorf("%q: %+v, want %q", test[0], row, test[2])
		}
	}
	row := Property{Type: "string | undefined", Required: true}
	if tidy(&row); row.Type != "string | undefined" {
		t.Error(row)
	}
}

// The shared types close combinations of properties. A table shows only what a user can write.
func TestClosed(t *testing.T) {
	dir := t.TempDir()
	write(t, dir, "closed.ts", `export type Valued<Value, Change = Value> =
  | { value?: never; defaultValue?: Value | undefined; onChange?: (value: Change) => void }
  | { value: Value | undefined; defaultValue?: never; onChange: (value: Change) => void };`)
	write(t, dir, "demo.tsx", `
 import type { Valued } from './closed.ts';
 interface Base<Choice extends string, Label extends string = string> {
  label: Name<Label>;
  /** The choice. */
  value?: NoInfer<Choice>;
 }
 type Mark = { dot?: false; count: number } | { dot: true; count?: never };
 export type DemoProps<Choice extends string, Label extends string = string> =
  Base<Choice, Label> & Valued<NoInfer<Choice>> & Mark;`)
	got, err := Read(dir, "demo.tsx", "DemoProps")
	want := []Property{
		{Name: "label", Type: "string", Required: true},
		{Name: "value", Type: "Choice", Comment: "The choice."},
		{Name: "defaultValue", Type: "Choice"},
		{Name: "onChange", Type: "(value: Choice) => void"},
		{Name: "dot", Type: "boolean"},
		{Name: "count", Type: "number"},
	}
	if err != nil || !slices.Equal(got, want) {
		t.Fatalf("%+v: %v", got, err)
	}
}

func TestUnclear(t *testing.T) {
	dir := t.TempDir()
	for _, text := range []string{
		"interface Props {bad: }", "type Props = { a: string;", "interface Props extends Missing { ok: boolean }",
		"type Props = Props;", "type Props = Pick<{ a: boolean }, 'a'>", "type Props = { [K in Keys]: string }",
		"type Props = Omit<{ok:boolean}, Keys>", "type Props = { x: string } |", "interface Props { a: string; /*",
	} {
		write(t, dir, "bad.ts", "\n"+text)
		if got, err := Read(dir, "bad.ts", "Props"); err == nil || !strings.Contains(err.Error(), "bad.ts:2:") {
			t.Errorf("%s: %v, %v", text, got, err)
		}
	}
}

func FuzzReader(f *testing.F) {
	for _, seed := range []string{"interface Props { a?: number }", "type Props = Partial<Props>", "type Props = Omit<B, 'x'>", "/*", "interface Props { x: (n: number) => void }"} {
		f.Add(seed)
	}
	folder, err := os.OpenRoot(f.TempDir())
	if err != nil {
		f.Fatal(err)
	}
	f.Cleanup(func() { folder.Close() })
	f.Fuzz(func(t *testing.T, text string) {
		if len(text) > 16384 {
			return
		}
		s, err := parse("input.ts", text)
		if err != nil {
			return
		}
		r := reader{root: folder, sources: map[string]*source{s.file: s}, active: map[reference]bool{}}
		defer catch(&err)
		r.named(s, "Props", 1, nil, nil)
	})
}

func TestFieldsWithoutSemicolons(t *testing.T) {
	dir := t.TempDir()
	write(t, dir, "props.ts", `interface Props<T> {
  readonly value: Map<string, T>
  // Short text.
  label?: string
  onChange: (x: T) => void
 }`)
	got, err := Read(dir, "props.ts", "Props")
	want := []Property{
		{Name: "value", Type: "Map<string, T>", Required: true},
		{Name: "label", Type: "string", Comment: "Short text."},
		{Name: "onChange", Type: "(x: T) => void", Required: true},
	}
	if err != nil || !slices.Equal(got, want) {
		t.Fatalf("%+v: %v", got, err)
	}
}

func TestTable(t *testing.T) {
	dir := t.TempDir()
	write(t, dir, "x.tsx", "interface ViewProps { /** Use `one` <b> */ text: Array<T>; }\n function View({text = '<i>'}: ViewProps){}")
	out, err := Tables(dir)("x.tsx", "ViewProps")
	if err != nil {
		t.Fatal(err)
	}
	for _, part := range []string{`<div class="nd-table nd">`, "<caption>ViewProps</caption>", `<code>text</code> <span class="docs-required">required</span>`, "Array&lt;T&gt;", "&lt;i&gt;", "Use <code>one</code> &lt;b&gt;"} {
		if !strings.Contains(out, part) {
			t.Errorf("missing %q in %s", part, out)
		}
	}
}
