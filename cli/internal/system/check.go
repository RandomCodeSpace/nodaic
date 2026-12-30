package system

import (
	"encoding/json"
	"fmt"
	"regexp"
	"slices"
	"sort"
	"strings"

	"github.com/RandomCodeSpace/nodaic/cli/internal/props"
)

// Same has the names of other libraries, and the parts of Nodaic for them.
var Same = map[string]string{
	"Accordion": "Disclosure", "Alert": "Note or Banner", "AlertDialog": "ConfirmDialog", "AppBar": "Bar",
	"Autocomplete": "Combobox", "Badge": "Tag or Count", "Box": "Stack", "Breadcrumb": "Breadcrumbs", "Callout": "Note",
	"Chip": "Tag", "CircularProgress": "ProgressCircle", "CodeEditor": "TextArea", "Collapse": "Disclosure",
	"Divider": "Separator", "Dropdown": "Menu or Select", "DropdownMenu": "Menu", "Flex": "Stack or Group",
	"FormControl": "Field", "FormField": "Field", "HStack": "Group", "IconPicker": "IconChoice", "Input": "TextInput", "InputNumber": "NumberInput",
	"Layout": "Shell", "LinearProgress": "Progress", "Loader": "Spinner", "Modal": "Dialog", "MultiSelect": "TagsInput or ChoiceCards",
	"Navbar": "Bar", "OTPInput": "PinInput", "Paper": "Card", "PasswordField": "PasswordInput", "Radio": "RadioGroup",
	"SegmentedControl": "Segmented", "Sheet": "Drawer", "Sidebar": "the rail of Shell, or the sidebar of Workspace", "SimpleGrid": "Grid",
	"Snackbar": "Toaster and the function toast", "Statistic": "Stat", "Stepper": "Steps", "TextField": "TextInput", "Textarea": "TextArea",
	"Toggle": "Switch or ToggleButton", "Typography": "Text or Heading", "Upload": "FileUpload", "VStack": "Stack",
}

// Fault is something in the code that does not fit to the design system.
type Fault struct {
	Line    int
	Message string
}

type found struct {
	Fault *struct {
		Line    int
		Message string
	}
	Imports []struct {
		From, Name, Local string
		Line              int
	}
	Elements []struct {
		Name             string
		Line             int
		Spread, Children bool
		Attributes       []struct {
			Name string
			Line int
			Text *string
		}
	}
}

// Check looks at code with JSX. `read` gives the imports and the elements as JSON: `code.ts` of the documentation tool.
// It finds names and properties that do not exist, values that are not permitted, and what breaks the look.
func (s *System) Check(code string, read func(code string) (string, error)) ([]Fault, error) {
	text, err := read(code)
	if err != nil {
		return nil, err
	}
	var f found
	if err := json.Unmarshal([]byte(text), &f); err != nil {
		return nil, err
	}
	if f.Fault != nil {
		return []Fault{{f.Fault.Line, f.Fault.Message}}, nil
	}
	var faults []Fault
	add := func(line int, format string, args ...any) {
		faults = append(faults, Fault{line, fmt.Sprintf(format, args...)})
	}
	parts := map[string]Part{}
	for _, item := range f.Imports {
		if !strings.HasPrefix(item.From, "@nodaic/") || strings.HasSuffix(item.From, ".css") {
			if strings.HasPrefix(item.From, "@nodaic/") && !s.hasStyles(item.From) {
				add(item.Line, "%s does not exist. The style files are %s.", item.From, strings.Join(s.styles(), ", "))
			}
			continue
		}
		i := slices.IndexFunc(s.Packages, func(pack Package) bool { return pack.Name == item.From })
		if i < 0 {
			add(item.Line, "The package %s does not exist. The packages are %s.", item.From, strings.Join(s.names(), ", "))
			continue
		}
		if item.Name == "*" || item.Name == "" {
			continue
		}
		if j := slices.IndexFunc(s.Packages[i].Parts, func(part Part) bool { return part.Name == item.Name }); j >= 0 {
			parts[item.Local] = s.Packages[i].Parts[j]
			continue
		}
		if other, _, ok := s.Part(item.Name); ok {
			add(item.Line, "%s is in %s, not in %s.", item.Name, other.Name, item.From)
			continue
		}
		if same, ok := Same[item.Name]; ok {
			add(item.Line, "%s has no %s. Use %s.", item.From, item.Name, same)
			continue
		}
		add(item.Line, "%s has no %s.%s", item.From, item.Name, near(item.Name, s.all()))
	}
	for _, element := range f.Elements {
		part, known := parts[element.Name]
		given := map[string]bool{}
		for _, attribute := range element.Attributes {
			given[attribute.Name] = true
			if !known {
				continue
			}
			i := slices.IndexFunc(part.Props, func(row props.Property) bool { return row.Name == attribute.Name })
			if help := closed[attribute.Name]; help != "" && i < 0 {
				add(attribute.Line, "<%s> has no property %s. %s", element.Name, attribute.Name, help)
				continue
			}
			if attribute.Name == "className" && attribute.Text != nil {
				for name := range strings.FieldsSeq(*attribute.Text) {
					if utility.MatchString(name) {
						add(attribute.Line, "<%s className>: %s does nothing. A class can change only the layout: the place, the size and the margin.%s", element.Name, name, choices(part))
					}
				}
			}
			if len(part.Props) == 0 {
				continue
			}
			if i < 0 {
				if !standard(attribute.Name) {
					names := make([]string, len(part.Props))
					for i, row := range part.Props {
						names[i] = row.Name
					}
					add(attribute.Line, "<%s> has no property %s.%s", element.Name, attribute.Name, near(attribute.Name, names))
				}
				continue
			}
			if values := union(part.Props[i].Type); attribute.Text != nil && values != nil && !slices.Contains(values, *attribute.Text) {
				add(attribute.Line, "<%s %s>: %q is not possible. Use %s.", element.Name, attribute.Name, *attribute.Text, strings.Join(values, ", "))
			}
		}
		if !known || element.Spread {
			continue
		}
		for _, row := range part.Props {
			if row.Required && !given[row.Name] && (row.Name != "children" || !element.Children) {
				add(element.Line, "<%s> needs the property %s (%s).", element.Name, row.Name, row.Type)
			}
		}
	}
	for i, line := range strings.Split(code, "\n") {
		if color := paint.FindStringSubmatch(line); color != nil {
			add(i+1, "%s is a color of your own. Use a token such as var(--nd-accent), so that it is correct in each look and scheme.", color[1])
		}
	}
	sort.SliceStable(faults, func(i, j int) bool { return faults[i].Line < faults[j].Line })
	return faults, nil
}

// What no component accepts. The components take these away: `native-props.ts` of `@nodaic/ui`.
var closed = map[string]string{
	"style":                   "The design comes from the look. For the place, the size and the margin, use a class with your own CSS.",
	"color":                   "Colors come from the look. Use `tone` or `variant`, if the component has it.",
	"dangerouslySetInnerHTML": "Give the content as children. For Markdown, use the page nodaic/docs-as-code.",
	"contentEditable":         "Use Editable, TextInput or TextArea.",
}

// The classes of Tailwind and similar tools for colors, letters, borders, shadows and inner space, also after `hover:`.
// A name of the application, such as `border-list`, is not one of them.
var utility = func() *regexp.Regexp {
	const value = `(?:\[\S+\]|\(\S+\)|[a-z]+-\d+|\d[\d.]*|px|xs|sm|md|base|lg|\d?xl|none|full|black|white|transparent|current|inherit)(?:/\S+)?`
	const box = `(?:-[xytrblse]{1,2})?`
	return regexp.MustCompile(`^(?:[^\s:]+:)*[!-]?(?:` + strings.Join([]string{
		`(?:bg|from|via|to|text|fill|stroke|accent|caret|decoration|ring-offset|tracking|leading|indent|p[xytrblse]?)-` + value,
		`(?:border|rounded|shadow|inset-shadow|drop-shadow|ring|outline)` + box + `(?:-` + value + `)?`,
		`(?:border|outline|decoration)-(?:solid|dashed|dotted|double|wavy)`,
		`font-(?:sans|serif|mono|thin|extralight|light|normal|medium|semibold|bold|extrabold|black|\[\S+)`,
		`tracking-(?:tighter|tight|normal|wide|wider|widest)`, `leading-(?:tight|snug|normal|relaxed|loose)`,
		`uppercase|lowercase|capitalize|normal-case|italic|not-italic|underline|overline|line-through|no-underline`,
		`cursor-(?:pointer|default|wait|text|move|help|not-allowed|grab|grabbing)|select-(?:none|text|all|auto)`,
	}, "|") + `)!?$`)
}()

// choices gives the properties that change the design of a component.
func choices(part Part) string {
	var names []string
	for _, row := range part.Props {
		if slices.Contains([]string{"variant", "tone", "size", "strong", "gap", "padding"}, row.Name) {
			names = append(names, row.Name)
		}
	}
	if len(names) == 0 {
		return ""
	}
	return " Use " + strings.Join(names, ", ") + "."
}

// A color as the value of a style. A color can also be data, for example the value of a `ColorInput`.
var paint = regexp.MustCompile(`(?i)(?:color|background|fill|stroke|border|shadow|outline)[\w-]*["']?\s*[:=]\s*["'\x60{]*[^;"'\x60]*?(#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\([^)]*\))`)

var word = regexp.MustCompile(`^'([^']*)'$`)

// union gives the values of a type such as `'small' | 'medium'`, or nil if it also has other ones.
func union(kind string) []string {
	var values []string
	for item := range strings.SplitSeq(kind, "|") {
		item = strings.TrimSpace(item)
		if item == "undefined" || item == "null" {
			continue
		}
		found := word.FindStringSubmatch(item)
		if found == nil {
			return nil
		}
		values = append(values, found[1])
	}
	return values
}

var html = func() map[string]bool {
	names := map[string]bool{}
	for name := range strings.FieldsSeq(`key ref children className id title lang dir hidden tabIndex role slot draggable
		spellCheck translate inert popover popoverTarget popoverTargetAction autoFocus nonce accessKey
		enterKeyHint inputMode is suppressHydrationWarning name value defaultValue checked
		defaultChecked type form formAction formEncType formMethod formNoValidate formTarget disabled readOnly required
		placeholder autoComplete autoCapitalize autoCorrect list max maxLength min minLength multiple pattern size step rows
		cols wrap accept capture htmlFor href target rel download hrefLang ping referrerPolicy media src srcSet sizes alt
		width height loading decoding fetchPriority crossOrigin useMap open cite dateTime span colSpan rowSpan headers scope
		abbr start reversed action method encType noValidate acceptCharset label selected high low optimum`) {
		names[name] = true
	}
	return names
}()

func standard(name string) bool {
	return html[name] || strings.HasPrefix(name, "aria-") || strings.HasPrefix(name, "data-") ||
		len(name) > 2 && strings.HasPrefix(name, "on") && name[2] >= 'A' && name[2] <= 'Z'
}

func (s *System) names() []string {
	names := make([]string, len(s.Packages))
	for i, pack := range s.Packages {
		names[i] = pack.Name
	}
	return names
}

func (s *System) all() []string {
	var names []string
	for _, pack := range s.Packages {
		for _, part := range pack.Parts {
			names = append(names, part.Name)
		}
	}
	return names
}

func (s *System) styles() []string {
	names := []string{"@nodaic/ui/paper.css", "@nodaic/ui/paper-fonts.css", "@nodaic/ui/transit.css", "@nodaic/ui/transit-fonts.css"}
	for _, pack := range s.Packages {
		if pack.Styles != "" && !slices.Contains(names, pack.Styles) {
			names = append(names, pack.Styles)
		}
	}
	sort.Strings(names)
	return names
}

func (s *System) hasStyles(name string) bool { return slices.Contains(s.styles(), name) }

// near gives the names that look like the wrong one.
func near(name string, names []string) string {
	type hit struct {
		name string
		far  int
	}
	var hits []hit
	small := strings.ToLower(name)
	for _, other := range names {
		low := strings.ToLower(other)
		far := distance(small, low)
		if len(small) > 3 && (strings.Contains(low, small) || strings.Contains(small, low) && len(low) > 3) {
			far = min(far, 2)
		}
		if far <= max(2, len(small)/3) {
			hits = append(hits, hit{other, far})
		}
	}
	if len(hits) == 0 {
		return ""
	}
	sort.SliceStable(hits, func(i, j int) bool { return hits[i].far < hits[j].far })
	var best []string
	for _, hit := range hits[:min(3, len(hits))] {
		best = append(best, hit.name)
	}
	return " Do you mean " + strings.Join(best, " or ") + "?"
}

// distance is the number of letters to change, to add or to remove.
func distance(a, b string) int {
	row := make([]int, len(b)+1)
	for j := range row {
		row[j] = j
	}
	for i := range len(a) {
		before := row[0]
		row[0] = i + 1
		for j := range len(b) {
			cost := before
			if a[i] != b[j] {
				cost++
			}
			before = row[j+1]
			row[j+1] = min(cost, before+1, row[j]+1)
		}
	}
	return row[len(b)]
}
