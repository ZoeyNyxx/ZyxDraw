# Clip

Shows only the part of a shape that falls inside other shapes (like SVG `clipPath`).

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

Define the clip once, with the shapes that are kept visible:

```
name is clip():
  rect(...)
```

Apply it to any shape (or group) with `clip-path=name`.

```python
top-half is clip():
  rect(width=100%, height=50%)

c is circle(cx=50, cy=50, r=50, fill=red, clip-path=top-half)
```

Equivalent SVG

```svg
<defs>
  <clipPath id="top-half" clipPathUnits="userSpaceOnUse" transform="translate(0,0)">
    <rect width="100" height="50" />
  </clipPath>
</defs>
<circle cx="50" cy="50" r="50" fill="red" clip-path="url(#top-half)" />
```

**Shapes inside a clip are placed in the box of the clipped shape.** `x=0, y=0` is its top-left corner and `100%` is its full width or height. So one clip works for shapes of any size and position.

## Attributes

| ZyxDraw   | SVG       | Description                   | Example value |
| --------- | --------- | ----------------------------- | ------------- |
| clip-path | clip-path | Name of a `clip` block to use | top-half      |

A `clip` block itself takes no attributes. It may contain `rect`, `circle`, `ellipse`, `polyline`, `polygon`, `path` and `text`; several shapes add up. Their fill and stroke do not matter.

## Examples

### 1. Keep the left half

```python
left-half is clip():
  rect(width=50%, height=100%)

box is rect(x=50, y=20, width=200, height=100, fill=orange, clip-path=left-half)
```

```svg
<defs>
  <clipPath id="left-half" clipPathUnits="userSpaceOnUse" transform="translate(50,20)">
    <rect width="100" height="100" />
  </clipPath>
</defs>
<rect x="50" y="20" width="200" height="100" fill="orange" clip-path="url(#left-half)" />
```

### 2. One clip, shapes of different sizes

```python
top-half is clip():
  rect(width=100%, height=50%)

small is circle(x=20, y=20, r=30, fill=red, clip-path=top-half)
big is circle(x=120, y=20, r=60, fill=blue, clip-path=top-half)
```

Each use gets its own SVG `clipPath`, sized to that shape.

```svg
<defs>
  <clipPath id="top-half-1" clipPathUnits="userSpaceOnUse" transform="translate(20,20)">
    <rect width="60" height="30" />
  </clipPath>
  <clipPath id="top-half-2" clipPathUnits="userSpaceOnUse" transform="translate(120,20)">
    <rect width="120" height="60" />
  </clipPath>
</defs>
<circle cx="50" cy="50" r="30" fill="red" clip-path="url(#top-half-1)" />
<circle cx="180" cy="80" r="60" fill="blue" clip-path="url(#top-half-2)" />
```

### 3. Round crop of a group

```python
round is clip():
  circle(cx=50%, cy=50%, r=40)

avatar is group(x=100, y=50, width=100, height=100, clip-path=round):
  rect(width=100%, height=100%, fill=steelblue)
  text("Hi", x=50%, y=40, align=middle, fill=white)
```

A group's position is already its own `transform`, so the clip needs no extra move.

```svg
<defs>
  <clipPath id="round" clipPathUnits="userSpaceOnUse" transform="translate(0,0)">
    <circle cx="50" cy="50" r="40" />
  </clipPath>
</defs>
<g transform="translate(100,50)" clip-path="url(#round)">
  <rect width="100" height="100" fill="steelblue" />
  <text x="50" y="40" fill="white" text-anchor="middle" dominant-baseline="hanging">Hi</text>
</g>
```

### 4. Bottom half of an ellipse (a cylinder base)

```python
lower-half is clip():
  rect(y=50%, width=100%, height=50%)

base is ellipse(x=20, y=100, rx=60, ry=15, fill=none, stroke=black, stroke-width=2, clip-path=lower-half)
```

```svg
<defs>
  <clipPath id="lower-half" clipPathUnits="userSpaceOnUse" transform="translate(20,100)">
    <rect y="15" width="120" height="15" />
  </clipPath>
</defs>
<ellipse cx="80" cy="115" rx="60" ry="15" fill="none" stroke="black" stroke-width="2" clip-path="url(#lower-half)" />
```

## Errors

| Code | Error |
| ---- | ----- |
| `circle(r=5, clip-path=nope)` | unknown clip `nope` |
| `empty is clip()` | a clip needs shapes indented below `:` |
| `rect(clip-path=1)` | `clip-path` must be the name of a clip |

## Notes

- Clips are defined at the top level of a file. Shapes defined in a library use the clips of their own file.
- A clip cannot contain a group, a line or a custom shape, and shapes inside a clip cannot use a clip themselves.
- The stroke of a clipped shape is clipped too (half of a border on the cut edge is hidden).
