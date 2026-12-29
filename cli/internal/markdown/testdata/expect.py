"""Write the structure that Python-Markdown and PyMdown give for each page in `pages`.

    python testdata/expect.py [folder]

The README has the versions of the programs.

The test in Go needs only the result. An outline has one line for each part, so that two different kinds of HTML can
be equal: a note of Material is `note`, and a note of Nodaic too.
"""

import pathlib
import re
import sys

import html5lib
import markdown
import yaml
from mkdocs.utils.meta import get_data

HERE = pathlib.Path(__file__).parent
HTML = "{http://www.w3.org/1999/xhtml}"
TONES = {
    "tip": "success", "hint": "success", "important": "success", "success": "success", "check": "success",
    "done": "success", "question": "neutral", "help": "neutral", "faq": "neutral", "example": "neutral",
    "quote": "neutral", "cite": "neutral", "warning": "warning", "caution": "warning", "attention": "warning",
    "failure": "danger", "fail": "danger", "missing": "danger", "danger": "danger", "error": "danger",
    "bug": "danger",
}
SHOWN = ("align", "alt", "height", "href", "id", "src", "target", "title", "width")
BLOCKS = {"p", "div", "ul", "ol", "dl", "table", "pre", "blockquote", "details", "section", "figure", "hr"}


def squash(text):
    return re.sub(r"[ \t\r\n\f]+", " ", text.replace("\ufe0f", ""))


class Outline:
    def __init__(self):
        self.lines = []
        self.text = ""

    def flush(self, depth):
        text = squash(self.text).strip(" ")
        if text:
            self.lines.append("  " * depth + "'" + text + "'")
        self.text = ""

    def add(self, depth, *words):
        self.flush(depth)
        self.lines.append("  " * depth + " ".join(str(word) for word in words if word))

    def children(self, node, depth, skip=()):
        self.text += node.text or ""
        self.loose(node)
        for child in node:
            if not isinstance(child.tag, str):
                self.text += child.tail or ""
                continue
            if child.tag == f"{HTML}br" and not squash(child.tail or "").strip():
                # The spaces before an element in a figure make a line break, which nobody wants.
                follower = next(iter(list(node)[list(node).index(child) + 1:]), None)
                if follower is not None and follower.tag == f"{HTML}figcaption":
                    continue
            if child not in skip:
                self.node(child, depth)
            self.text += child.tail or ""
        self.flush(depth)

    def loose(self, node):
        """Put the text after a fence in a paragraph. A browser closes the paragraph before the fence."""
        if node.tag in (f"{HTML}li", f"{HTML}dd"):
            return
        for i, child in enumerate(list(node)):
            fence = isinstance(child.tag, str) and "highlight" in child.get("class", "") and child.tag != f"{HTML}code"
            if not fence or not squash(child.tail or "").strip() and not self.inline(node, list(node).index(child) + 1):
                continue
            made = html5lib.parseFragment("<p></p>")[0]
            made.text, child.tail = child.tail, None
            at = list(node).index(child) + 1
            node.insert(at, made)
            while self.inline(node, at + 1):
                following = node[at + 1]
                node.remove(following)
                made.append(following)

    def inline(self, node, i):
        return i < len(node) and isinstance(node[i].tag, str) and node[i].tag.removeprefix(HTML) not in BLOCKS \
            and not re.fullmatch(r"h\d", node[i].tag.removeprefix(HTML))

    def attributes(self, node, hidden=()):
        words = [f'{name}="{squash(node.get(name).replace("%20", " "))}"' for name in SHOWN if name not in hidden and name in node.attrib]
        classes = [c for c in node.get("class", "").split() if c not in hidden]
        # A button of Material becomes a button of Nodaic.
        classes = [c.replace("md-button", "nd-button") for c in classes if c != "md-button--primary"]
        words += sorted("." + c for c in classes)
        return words

    def code(self, node, depth):
        code = node.find(f".//{HTML}code")
        title = node.find(f".//{HTML}span[@class='filename']")
        language = re.search(r"language-(\S+)", node.get("class", "") + " " + (code.get("class") or ""))
        marked, start, lines = [], None, [""]

        def walk(part, on):
            nonlocal start
            if "linenos" in part.get("class", ""):
                start = start or part.get("data-linenos").strip()
                add(part.tail, on)
                return
            inside = on or part.get("class") == "hll"
            add(part.text, inside)
            for child in part:
                walk(child, inside)
            if part is not code:
                add(part.tail, on)

        def add(text, on):
            for i, piece in enumerate((text or "").split("\n")):
                if i:
                    lines.append("")
                if on and len(lines) not in marked and (piece or i == 0):
                    marked.append(len(lines))
                lines[-1] += piece

        walk(code, False)
        text = "\n".join(lines).rstrip()
        self.add(
            depth, "code", language and language[1] != "text" and language[1],
            title is not None and f'title="{title.text}"' or "", start and f"start={start}",
            marked and "marked=" + ",".join(map(str, marked)),
        )
        self.lines += ["  " * (depth + 1) + "| " + line.rstrip() for line in text.split("\n")]

    def node(self, node, depth):
        tag = node.tag.removeprefix(HTML)
        classes = node.get("class", "").split()
        find = lambda path: node.find(re.sub(r"(^|/)(\w)", rf"\1{HTML}\2", path))
        if tag in ("script", "style"):
            return
        if tag in ("em", "strong") and len(node) == 1 and not (node.text or node[0].tail) and tag == "em" \
                and node[0].tag == f"{HTML}strong" and not node.attrib and not node[0].attrib:
            # The order of the two elements has no meaning.
            self.add(depth, "strong")
            self.add(depth + 1, "em")
            self.children(node[0], depth + 2)
        elif "admonition" in classes:
            kinds = [c for c in classes if c != "admonition"]
            side = "inline" in kinds and ("end" if "end" in kinds else "start") or ""
            self.add(depth, "note", TONES.get((kinds or [""])[0], "info"), side)
            title = find("p")
            title = title if title is not None and title.get("class") == "admonition-title" else None
            if title is not None:
                self.add(depth + 1, "title")
                self.children(title, depth + 2)
            self.children(node, depth + 1, [title])
        elif tag == "details":
            self.add(depth, "disclosure", "open" if "open" in node.attrib else "")
            title = find("summary")
            if title is not None:
                self.add(depth + 1, "title")
                self.children(title, depth + 2)
            else:
                # A browser shows this name.
                self.lines += ["  " * (depth + 1) + "title", "  " * (depth + 2) + "'Details'"]
            self.children(node, depth + 1, [title])
        elif "tabbed-set" in classes:
            self.add(depth, "tabs")
            inputs = node.findall(f"{HTML}input")
            labels = node.findall(f"{HTML}div[@class='tabbed-labels']/{HTML}label")
            blocks = node.findall(f"{HTML}div[@class='tabbed-content']/{HTML}div")
            for radio, label, block in zip(inputs, labels, blocks, strict=True):
                self.add(depth + 1, "tab", "selected" if "checked" in radio.attrib else "")
                self.add(depth + 2, "title")
                self.children(label, depth + 3)
                self.children(block, depth + 2)
        elif "progress" in classes:
            bar = node[0]
            self.add(depth, "progress", bar.get("style").removeprefix("width:").rstrip("%").rstrip("0").rstrip("."))
            self.children(bar[0], depth + 1)
        elif "caption-prefix" in classes:
            self.add(depth, "number", node.text)
        elif tag == "code":
            self.add(depth, tag, *self.attributes(node, [c for c in classes if re.match("highlight|language-", c)]))
            self.text = "".join(node.itertext())
            self.flush(depth + 1)
        elif "highlight" in classes or tag == "pre" and find("code") is not None:
            self.code(node, depth)
        elif "arithmatex" in classes:
            self.add(depth, "math", squash("".join(node.itertext())).strip())
        elif tag == "table":
            self.add(depth, "table")
            for row in node.iter(f"{HTML}tr"):
                cells = list(row)
                self.add(depth + 1, "row")
                for cell in cells:
                    numeric = "right" in cell.get("style", "")
                    self.add(depth + 2, "cell", "numeric" if numeric else "", *self.attributes(cell))
                    self.children(cell, depth + 3)
        elif tag in ("ul", "ol"):
            start = node.get("start", "1")
            self.add(depth, "list", tag == "ol" and "ordered", start != "1" and f"start={start}",
                     *self.attributes(node, ["task-list"]))
            self.children(node, depth + 1)
        elif tag == "li":
            box = node.find(f".//{HTML}input") if "task-list-item" in classes else None
            state = "" if box is None else "done" if "checked" in box.attrib else "todo"
            self.add(depth, "item", state, *self.attributes(node, ["task-list-item"]))
            self.children(node, depth + 1)
        elif tag == "input" or "task-list-control" in classes:
            return
        elif "footnote" in classes:
            for i, note in enumerate(find("ol"), 1):
                self.add(depth, "footnote", i)
                self.children(note, depth + 1)
        elif "footnote-backref" in classes:
            self.text = self.text.rstrip("\xa0")
            return
        elif tag == "sup" and node.get("id", "").startswith("fnref"):
            self.add(depth, "reference", node[0].text)
        elif "toc" in classes:
            self.add(depth, "contents")
            self.children(node, depth + 1)
        elif "keys" in classes:
            self.add(depth, "keys")
            for key in node.findall(f"{HTML}kbd"):
                self.add(depth + 1, "kbd")
                self.children(key, depth + 2)
        elif "twemoji" in classes and tag == "img":
            self.text += node.get("alt")
        elif "twemoji" in classes:
            self.add(depth, "icon", *self.attributes(node, ["twemoji"]))
        elif "comment" in classes and "critic" in classes:
            self.add(depth, "comment")
            self.children(node, depth + 1)
        elif "headerlink" in classes:
            self.add(depth, "permalink", node.get("href"))
        elif tag == "p" and not node.attrib and not squash("".join(node.itertext())).strip("↩\ufe0e\xa0 ") \
                and all("footnote-backref" in child.get("class", "") for child in node):
            return
        else:
            self.add(depth, tag, *self.attributes(node, ["critic", "block"]))
            self.children(node, depth + 1)


def outline(html):
    # A browser ends the paragraph before a `div`. Our bar is a `span`, so that the text stays together.
    html = re.sub(r'<div class="(progress[^"]*)">\s*<div (.*?)>\s*<p class="progress-label">(.*?)</p>\s*</div>\s*</div>',
                  r'<span class="\1"><span \2><b>\3</b></span></span>', html)
    tree = html5lib.parseFragment(html)
    result = Outline()
    result.children(tree, 0)
    return "\n".join(result.lines) + "\n"


def extensions(name):
    sets = yaml.unsafe_load((HERE / "extensions.yml").read_text())
    chosen = sets.get(name) or sets[name.split("-")[0]]
    result = {"toc": {}, "tables": {}, "fenced_code": {}}
    for part in chosen:
        result.update(part if isinstance(part, dict) else {part: {}})
    result = {key: value or {} for key, value in result.items()}
    if "pymdownx.highlight" in result or "pymdownx.superfences" in result:
        # The outline reads the language and the numbers from the HTML.
        result.setdefault("pymdownx.highlight", {}).update(
            pygments_lang_class=True, linenums_style="pymdownx-inline")
    if "pymdownx.snippets" in result:
        result["pymdownx.snippets"]["base_path"] = [str(HERE / "snippets")]
    return result


def convert(text, options):
    options = {key: dict(value) for key, value in options.items()}
    reader = markdown.Markdown(extensions=list(options), extension_configs=options)
    return reader.convert(get_data(text)[0])


if __name__ == "__main__":
    folder = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "pages"
    for page in sorted(folder.glob("*.md")):
        html = convert(page.read_text(), extensions(page.stem))
        page.with_suffix(".txt").write_text(outline(html))
