# Others

/// tab | One
First.
///

/// tab | Two *b*
Second.
///

/// tab | Three
    new: true

Third.
///

/// tab | Four
    select: true

Fourth.
///

/// define
Apple

- A fruit.
- A company.

Pear
Tree

- A fruit

    with two parts.
///

/// html | div#box.result.wide[title="A title" data-x=y]
Text *with* marks.

- List
///

/// html | p
Only a **line**

of text
///

/// html | span.a
Text *b*
///

/// html | pre
Text *without* marks & <b>
    indent
///

/// html | section
Also *without*
///

/// html | section
    markdown: block

With *marks*
///

/// html | div
    markdown: raw

```
fence
```
///

![A picture](a.png)

/// figure-caption
Text of the caption.
///

| A | B |
|---|---|
| 1 | 2 |

/// table-caption | < #my-table.wide
On top.
///

![B](b.png)

/// figure-caption | ^1

///

![C](c.png)

/// figure-caption
Outside

- list
///

![D](d.png)

/// figure-caption | 4.2
Number.
///

![E](e.png)

/// caption
Without a number.
///

//// html | div
![F](f.png)

/// figure-caption
Last.
///
////

<figure markdown>
![G](g.png)
</figure>

/// figure-caption
In an element.
///
