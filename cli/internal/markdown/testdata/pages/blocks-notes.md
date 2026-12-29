# Blocks

/// note
Text of the note.

- A list

  with text
///

/// note | A *title*
    attrs: {class: extra, id: my-note}

Text after the options.
///

/// note |
No title.
///

/// my-type
Its own name and title.
///

/// admonition | Kind
    type: tip

Text.
///

/// admonition
Nothing.
///

/// admonition | Side
    attrs: {class: inline end}

Beside.
///

/// details | More
    open: true
    type: warning

Text in it.
///

/// details | Less

    code = 1
///

/// details

    code = 2

Text.
///

/// collapse-it
Text.
///

//// note | Outside
Before.

/// warning
Inside.
///

/// details | Deep
```python
/// note
```
///

After.
////

Text before
/// note
Directly.
///
Text after

/// unknown
This is only text.
///

/// note
    wrong: 1

This too.
///

    /// note
    In code.
    ///

- Item

    /// note | In a list
    Text.

    - Inner
    ///

- Second item

    More text.

    /// warning
    ```
    code
    ```
    ///

> /// note
> In a quote.
>
> Again.
> ///

!!! note

    /// tab | One
    Text.
    ///

<div markdown>
/// note
In an element.
///
</div>

/// note
No end.

# Heading in it
