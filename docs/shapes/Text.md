# Text

Draws text.

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

```python
title is text("Hello", x=20, y=20)
```

The first value, in quotes, is the text itself.

Equivalent SVG

```svg
<text x="20" y="20" dominant-baseline="hanging">Hello</text>
```

`x` / `y` are the top-left of the text (like every other shape). In SVG, `y` is the baseline, so the output uses `dominant-baseline="hanging"` to keep the same meaning.

## Attributes

| ZyxDraw     | SVG           | Alias | Description                     | Example value/Unit |
| ----------- | ------------- | ----- | ------------------------------- | ------------------ |
| (first value) | text content |      | The text                        | "Hello"            |
| x           | x             | left  | Left of the text                | 5, 5px, 5%         |
| y           | y             | top   | Top of the text                 | 5, 5px, 5%         |
| font-size   | font-size     |       | Size (pixels)                   | 16                 |
| font-family | font-family   |       | Font                            | Arial, serif       |
| font-weight | font-weight   |       | Boldness                        | normal, bold       |
| font-style  | font-style    |       | Slant                           | italic             |
| text-anchor | text-anchor   | align | Alignment at `x`, or at `start` on a path | start, middle, end |
| fill        | fill          |       | Text color                      | black              |
| along       | textPath `href` |     | Name of a path the text follows | curve              |
| start       | textPath `startOffset` | start-offset | Where the text starts on its path | 20, 50% (of the path's length) |
| reverse     | (the path is copied the other way round) | | Runs the text along its path the other way, so it sits on the other side | no, yes |

Also supports all [common attributes](Common.md).

## Examples

### 1. Plain

```python
t is text("Hello World", x=20, y=20)
```

```svg
<text x="20" y="20" dominant-baseline="hanging">Hello World</text>
```

### 2. Size and color

```python
t is text("Big red text", x=20, y=20, font-size=32, fill=red)
```

```svg
<text x="20" y="20" font-size="32" fill="red" dominant-baseline="hanging">Big red text</text>
```

### 3. Font

```python
t is text("Styled", x=20, y=20, font-family=serif, font-size=28, font-weight=bold, font-style=italic)
```

```svg
<text x="20" y="20" font-family="serif" font-size="28" font-weight="bold" font-style="italic" dominant-baseline="hanging">Styled</text>
```

### 4. Centered on the frame

```python
t is text("Centered", x=50%, y=20, align=middle)
```

```svg
<text x="200" y="20" text-anchor="middle" dominant-baseline="hanging">Centered</text>
```

### 5. Label inside a shape

```python
box is rect(x=20, y=20, width=160, height=60, radius=8, fill=lightblue)
label is text("API", x=100, y=40, align=middle, font-size=20)
```

```svg
<rect x="20" y="20" width="160" height="60" rx="8" ry="8" fill="lightblue" />
<text x="100" y="40" text-anchor="middle" font-size="20" dominant-baseline="hanging">API</text>
```

### 6. Relative to a shape

```python
box is rect(x=20, y=20, width=160, height=60, fill=lightblue)
caption is text("Service", below=box 10, x=20)
```

caption.y = 20 + 60 + 10 = 90

```svg
<rect x="20" y="20" width="160" height="60" fill="lightblue" />
<text x="20" y="90" dominant-baseline="hanging">Service</text>
```

### 7. Special characters

Use `\"` for a quote and `\n` for a new line.

```python
t is text("Line 1\nLine 2", x=20, y=20)
```

```svg
<text x="20" y="20" dominant-baseline="hanging">
  <tspan x="20" dy="0">Line 1</tspan>
  <tspan x="20" dy="1.2em">Line 2</tspan>
</text>
```

### 8. Along a path

```python
curve is path(d="M 0 80 C 60 0 140 0 200 80", fill=none, stroke=gray, x=20, y=20)
label is text("Along the curve", along=curve, start=50%, align=middle)
```

```svg
<defs>
  <path id="along-curve-1" d="M 20 100 C 80 20 160 20 220 100" />
</defs>
<path d="M 20 100 C 80 20 160 20 220 100" fill="none" stroke="gray" />
<text text-anchor="middle"><textPath href="#along-curve-1" startOffset="50%">Along the curve</textPath></text>
```

- The text sits on the path and follows its direction. If it comes out upside down or on the wrong side, add `reverse=yes`: the copy in `<defs>` is written the other way round. The path itself is not changed. SVG 2's `side="right"` would do the same, but not every browser supports it.
- `font-size` and the other font attributes work as usual. On a tight curve, a smaller size keeps the letters apart.
- `start=50%` with `align=middle` centers the text on the path.
- The path is copied into `<defs>`, so the text still follows it when the path is hidden (`display=none`) or in another group.
- The text takes the path's box. It cannot be dragged on its own: move the path, or change `start`.
- The path's `rotate` and `scale` turn the text too. A `rotate` or `scale` on a group around the path is not followed.

## Errors

| Code | Error |
| ---- | ----- |
| `t is text(x=10, y=10)` | missing text |
| `t is text("Hi", font-size=-5)` | font size must be more than 0 |
| `t is text("Hi", font-size=10%)` | percent is not supported for `font-size` |
| `t is text("Hi", align=center)` | `align` must be start, middle or end |
| `t is text("Hi", along=nope)` | unknown shape `nope` |
| `box is rect(width=10, height=10)` `t is text("Hi", along=box)` | `along` needs a path: `box` is a rect |
| `p is path(d="M 0 0 L 100 0")` `t is text("Hi", along=p, x=10)` | `x` has no effect: the text follows its path |
| `t is text("Hi", start=10)` | `start` needs `along=` |
| `t is text("Hi", reverse=yes)` | `reverse` needs `along=` |
| `p is path(d="M 0 0 L 100 0")` `t is text("A\nB", along=p)` | a text along a path is one line |

## Notes

- A text's width depends on the font, so `right-of` and `below` use the measured size of the text.
- OPEN: automatic wrapping inside a width (`width=100`).
- Characters like `<` and `&` are escaped in the SVG output.
