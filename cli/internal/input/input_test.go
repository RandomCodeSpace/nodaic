package input

import "testing"

func TestClean(t *testing.T) {
	for _, test := range [][2]string{
		{"a\r\nb\r\n", "a\nb\n"}, {"\xef\xbb\xbfa", "a"}, {"a\nb", "a\nb"}, {"a\rb", "a\rb"}, {"", ""},
	} {
		if got := string(Clean([]byte(test[0]))); got != test[1] {
			t.Errorf("%q: %q, want %q", test[0], got, test[1])
		}
	}
}
