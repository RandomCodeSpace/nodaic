// Package script runs JavaScript in this program, without Node and without access to files or the network.
package script

import (
	"errors"
	"fmt"
	"sync"
	"time"

	"github.com/dop251/goja"
)

// The parts of a browser that the libraries ask for when they start. They do nothing here.
const browser = `
var self = globalThis;
var performance = { now: () => Date.now() };
var console = { log() {}, info() {}, warn() {}, error() {}, debug() {} };
var setTimeout = () => 0, clearTimeout = () => {}, setInterval = () => 0, clearInterval = () => {};
var queueMicrotask = (run) => { run(); };
var structuredClone = (value) => JSON.parse(JSON.stringify(value));
var TextEncoder = class { encode(text) { return text; } };
var TextDecoder = class { decode(text) { return text; } };
var MessageChannel = class { constructor() { this.port1 = {}; this.port2 = { postMessage() {} }; } };
var ReadableStream = class {};
var AbortController = class { constructor() { this.signal = { addEventListener() {} }; } };
var URL = class {
  constructor(address) {
    const found = /^([a-z][a-z\d+.-]*:)(?:\/\/([^/?#]*))?/i.exec(address);
    if (!found) throw new TypeError('Invalid URL');
    this.protocol = found[1].toLowerCase();
    this.host = found[2] || '';
    this.href = String(address);
  }
};`

// Program is a script that many goroutines can use at the same time. Each one gets its own copy of the engine.
type Program struct {
	code  *goja.Program
	limit time.Duration
	free  sync.Pool
}

type engine struct {
	vm        *goja.Runtime
	functions map[string]goja.Callable
}

// Compile reads a script. The functions that Go calls are properties of `globalThis`. A call that needs more time
// than the limit stops with an error.
func Compile(name, source string, limit time.Duration) (*Program, error) {
	code, err := goja.Compile(name, source, false)
	if err != nil {
		return nil, err
	}
	return &Program{code: code, limit: limit}, nil
}

func (p *Program) start() (*engine, error) {
	if e, ok := p.free.Get().(*engine); ok {
		return e, nil
	}
	vm := goja.New()
	vm.SetMaxCallStackSize(4000)
	if _, err := vm.RunString(browser); err != nil {
		return nil, err
	}
	if _, err := vm.RunProgram(p.code); err != nil {
		return nil, err
	}
	return &engine{vm: vm, functions: map[string]goja.Callable{}}, nil
}

// Call runs a function of the script and gives its result as a text.
func (p *Program) Call(name string, args ...string) (string, error) {
	e, err := p.start()
	if err != nil {
		return "", err
	}
	run, ok := e.functions[name]
	if !ok {
		if run, ok = goja.AssertFunction(e.vm.Get(name)); !ok {
			return "", fmt.Errorf("the script has no function %s", name)
		}
		e.functions[name] = run
	}
	values := make([]goja.Value, len(args))
	for i, arg := range args {
		values[i] = e.vm.ToValue(arg)
	}
	timer := time.AfterFunc(p.limit, func() { e.vm.Interrupt("time") })
	result, err := run(goja.Undefined(), values...)
	if !timer.Stop() {
		// The engine is in an unknown state, so nobody uses it again.
		return "", errors.New("it takes too long. Make it smaller")
	}
	if err != nil {
		var thrown *goja.Exception
		if errors.As(err, &thrown) {
			p.free.Put(e)
			if object, ok := thrown.Value().(*goja.Object); ok {
				return "", errors.New(object.Get("message").String())
			}
			return "", errors.New(thrown.Value().String())
		}
		return "", err
	}
	p.free.Put(e)
	return result.String(), nil
}
