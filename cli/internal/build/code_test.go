package build

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/RandomCodeSpace/nodaic/cli/internal/assets"
	"github.com/RandomCodeSpace/nodaic/cli/internal/system"
)

func TestCheckCode(t *testing.T) {
	if _, err := assets.Script("code.js"); err != nil {
		t.Skip(err)
	}
	folder, err := filepath.Abs("../../../packages")
	if err != nil {
		t.Fatal(err)
	}
	s, err := system.Read(folder, nil)
	if err != nil {
		t.Fatal(err)
	}
	for name, test := range map[string]struct {
		code string
		want []string
	}{
		"correct": {`import { Button, Field, TextInput, SunIcon } from '@nodaic/ui';
import type { Anything } from '@nodaic/ui';
import '@nodaic/ui/styles.css';
export const Page = (rest: object) => <form onSubmit={() => undefined}>
  <Field label="Name"><TextInput name="name" required data-x="1" aria-label="a" /></Field>
  <Button variant="primary" type="submit" {...rest}><SunIcon /> Save</Button>
</form>;`, nil},
		"wrong": {`import { Button, Buton, DataTable, TextField } from '@nodaic/ui';
import { X } from '@nodaic/forms';
import '@nodaic/ui/style.css';
export const Page = () => <div>
  <Button variant="big" color="red" style={{ color: '#ff0000' }}>Save</Button>
  <DataTable />
</div>;`, []string{
			"1: @nodaic/ui has no Buton. Do you mean Button",
			"1: DataTable is in @nodaic/table, not in @nodaic/ui.",
			"1: @nodaic/ui has no TextField. Use TextInput.",
			"2: The package @nodaic/forms does not exist.",
			"3: @nodaic/ui/style.css does not exist.",
			`5: <Button variant>: "big" is not possible. Use primary, secondary, quiet, danger, link.`,
			"5: <Button> has no property color.",
			"5: <Button> has no property style. The design comes from the look.",
			"5: #ff0000 is a color of your own.",
		}},
		"design": {"import { Stack } from '@nodaic/ui';\nexport default () => <Stack className=\"mt-4 w-full p-4\" contentEditable>a</Stack>;", []string{
			"2: <Stack className>: p-4 does nothing. A class can change only the layout: the place, the size and the margin. Use gap, padding.",
			"2: <Stack> has no property contentEditable. Use Editable",
		}},
		"missing": {"import { Field, IconButton as Icon } from '@nodaic/ui';\nexport default () => <Icon><b /></Icon>;", []string{"2: <Icon> needs the property label"}},
		"syntax":  {"const a = <b>;\n", []string{"1: Unterminated JSX"}},
	} {
		faults, err := s.Check(test.code, ReadCode)
		if err != nil {
			t.Fatal(name, err)
		}
		if len(faults) != len(test.want) {
			t.Errorf("%s: %d faults, want %d: %v", name, len(faults), len(test.want), faults)
			continue
		}
		for i, fault := range faults {
			line, message, _ := strings.Cut(test.want[i], ": ")
			if line != string(rune('0'+fault.Line)) || !strings.HasPrefix(fault.Message, message) {
				t.Errorf("%s: %d: %s\n  want %s", name, fault.Line, fault.Message, test.want[i])
			}
		}
	}
}

// The examples of the documentation are correct, so a fault in one of them is a false alarm.
func TestExamplesHaveNoFault(t *testing.T) {
	if _, err := assets.Script("code.js"); err != nil {
		t.Skip(err)
	}
	folder, err := filepath.Abs("../../../packages")
	if err != nil {
		t.Fatal(err)
	}
	s, err := system.Read(folder, nil)
	if err != nil {
		t.Fatal(err)
	}
	files, err := filepath.Glob("../../../site/examples/*/*.tsx")
	if err != nil || len(files) < 200 {
		t.Fatal(len(files), err)
	}
	for _, file := range files {
		content, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		faults, err := s.Check(string(content), ReadCode)
		if err != nil {
			t.Fatal(file, err)
		}
		for _, fault := range faults {
			t.Errorf("%s:%d: %s", strings.TrimPrefix(file, "../../../site/examples/"), fault.Line, fault.Message)
		}
	}
}
