# Common attributes

These work on every shape (`rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `path`, `text`, `group`).

## Style attributes

| Attribute        | Description                         | Example           |
| ---------------- | ----------------------------------- | ----------------- |
| fill             | Fill color, a [gradient](Gradient.md) or [pattern](Pattern.md) name, or `none` | red, #f00, sky, none |
| fill-opacity     | Fill transparency, 0 to 1           | 0.5               |
| stroke           | Border color, or a [gradient](Gradient.md) or [pattern](Pattern.md) name | black, sky |
| stroke-width     | Border thickness (pixels)           | 3                 |
| stroke-opacity   | Border transparency, 0 to 1        | 0.5               |
| stroke-dasharray | Dashed border, as `"dash gap"`      | "8 4"             |
| opacity          | Whole shape transparency, 0 to 1    | 0.5               |
| shadow           | A soft shadow: `yes`, `no` or its size in pixels (see [Shadow](#shadow)) | yes, 8 |
| display          | `none` hides the shape (see [Hiding shapes](#hiding-shapes)) | none, inline |
| style            | One or more named styles            | primary, primary bold |
| clip-path        | Name of a [clip](Clip.md) block     | top-half          |

## Colors

```python
a is rect(width=50, height=50, fill=red)              # name
b is rect(x=60, width=50, height=50, fill=#4a90d9)    # hex
c is rect(x=120, width=50, height=50, fill=rgb(0,128,0))
```

```svg
<rect width="50" height="50" fill="red" />
<rect x="60" width="50" height="50" fill="#4a90d9" />
<rect x="120" width="50" height="50" fill="rgb(0,128,0)" />
```

## Position attributes

| Attribute | Description                                  | Example   |
| --------- | -------------------------------------------- | --------- |
| x / left  | Distance from the parent's left edge         | 20, 10%   |
| y / top   | Distance from the parent's top edge          | 20, 10%   |
| right     | Distance from the parent's right edge        | 20, 10%   |
| bottom    | Distance from the parent's bottom edge       | 20, 10%   |
| right-of  | Place beside a shape: `shape gap`            | a 40      |
| left-of   | Place beside a shape: `shape gap`            | a 40      |
| above     | Place above a shape: `shape gap`             | a 20      |
| below     | Place below a shape: `shape gap`             | a 20      |

- A number is pixels. A number with `%` is a percent of the parent's size.
- Each axis can be positioned only one way. `x` with `left`, `x` with `right-of`, or `right-of` with `left-of` is an error.
- `left` + `right` (or `top` + `bottom`) stretches the shape, so `width` (or `height`) must not also be given.
- Anchors cannot form a loop (`a` right of `b`, `b` right of `a`).

## Rotate and scale

| Attribute | Description                                                        | Example      |
| --------- | ------------------------------------------------------------------ | ------------ |
| rotate    | Turn, in degrees. Positive is clockwise, negative anticlockwise    | 30, -57.5    |
| scale     | Size factor: one number for both directions, or `horizontal vertical` | 2, 1.1, -1 1 |

- Both work around the center of the shape's box, and also on groups and custom shapes.
- They change only how the shape is drawn. Positions, sizes, `%` and anchors (`right-of=a`) still use the unturned box, like CSS transforms.
- A negative scale mirrors: `scale=-1 1` flips left to right, `scale=1 -1` top to bottom. `0` is an error.
- A group without `width` / `height` has a box from its own corner to the far edge of its children. To turn a custom shape around its middle, draw its parts from `0,0`.

### 1. Turned card

```python
card is rect(x=150, y=50, width=100, height=50, fill=orange, rotate=30)
```

```svg
<rect x="150" y="50" width="100" height="50" transform="rotate(30 200 75)" fill="orange" />
```

### 2. Bigger, from the center

```python
c is circle(cx=100, cy=100, r=20, fill=gold, scale=2)
```

```svg
<circle cx="100" cy="100" r="20" transform="translate(100 100) scale(2) translate(-100 -100)" fill="gold" />
```

### 3. Mirrored arrow

```python
back is polygon(x=150, points="0,20 60,20 60,0 100,40 60,80 60,60 0,60", fill=orange, scale=-1 1)
```

```svg
<polygon points="150,20 210,20 210,0 250,40 210,80 210,60 150,60" transform="translate(200 40) scale(-1 1) translate(-200 -40)" fill="orange" />
```

## Layer order

Later shapes are drawn on top of earlier ones.

## Comments

```python
# This is a comment
box is rect(width=100, height=50)   # so is this
```

In the text editor, `Ctrl+/` (`Cmd+/` on a Mac) comments or uncomments the selected lines.

A commented-out shape is gone: shapes placed next to it and lines to it stop working. To hide a shape for a while, use `display=none` instead (below).

## Hiding shapes

`display=none` hides a shape, like in SVG. Use it to hide the shapes behind while you work on the ones in front.

- The hidden shape still has its place. Shapes placed next to it (`right-of=a`) and lines to it (`from=a`) stay where they are.
- On a group or a custom shape, it hides all of its parts.
- It is saved in the file, and exported SVG keeps it as `display="none"`.
- `display=inline` is the default (shown). It can show a shape that a style hides.
- In the text editor, the eye next to a shape's line number writes or removes `display=none` for you.
- Hidden shapes cannot be selected in the drawing. Select them in the text.

### 1. Hidden background

```python
back is rect(width=100, height=60, fill=lightgray, display=none)
front is rect(right-of=back 20, width=50, height=60, fill=orange)
```

```svg
<rect width="100" height="60" fill="lightgray" display="none" />
<rect x="120" width="50" height="60" fill="orange" />
```

## Shadow

`shadow=yes` puts a soft shadow under a shape, a little down and to the right. A number sets its size in pixels: how far it falls and how soft it is. `yes` is 4, and `no` (or 0) is none.

- It works on every shape, a group and a custom shape. On a group, the group casts one shadow, as one piece.
- The shadow is black, partly see-through, so it suits any color. There is one attribute only: no shadow color, glow or blur of its own.
- It is written as a plain SVG `filter`, one for each size used.

### 1. A card

```python
card is rect(x=20, y=20, width=160, height=90, radius=8, fill=white, shadow=yes)
```

```svg
<defs>
  <filter id="shadow" filterUnits="userSpaceOnUse" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="2" />
    <feOffset dx="1" dy="2" />
    <feComponentTransfer>
      <feFuncA type="linear" slope="0.3" />
    </feComponentTransfer>
    <feMerge>
      <feMergeNode />
      <feMergeNode in="SourceGraphic" />
    </feMerge>
  </filter>
</defs>
<rect x="20" y="20" width="160" height="90" rx="8" ry="8" fill="white" filter="url(#shadow)" />
```

### 2. A bigger shadow

```python
note is rect(x=20, y=20, width=120, height=60, fill=lightyellow, shadow=8)
```

```svg
<defs>
  <filter id="shadow-8" filterUnits="userSpaceOnUse" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="4" />
    <feOffset dx="2" dy="4" />
    <feComponentTransfer>
      <feFuncA type="linear" slope="0.3" />
    </feComponentTransfer>
    <feMerge>
      <feMergeNode />
      <feMergeNode in="SourceGraphic" />
    </feMerge>
  </filter>
</defs>
<rect x="20" y="20" width="120" height="60" fill="lightyellow" filter="url(#shadow-8)" />
```

## Errors

| Code | Error |
| ---- | ----- |
| `rect(width=10, shadow=big)` | `shadow` takes `yes`, `no` or a size in pixels |
| `rect(width=10, shadow=-2)` | the size cannot be below 0 |
| `rect(width=10, shadow=10%)` | the size is in pixels, not percent |
| `rect(width=10, display=hidden)` | `display` takes only `inline` or `none` |
| `rect(width=10, stroek=red)` | unknown attribute `stroek`. Did you mean `stroke`? |
| `rect(width=10, display=nonee)` | `display` must be one of: inline, none. Did you mean `none`? |
