# Built-in shapes

End-user reference for the built-in shapes, with the equivalent SVG for each example. The examples are also meant to be test cases: each ZyxDraw snippet should render the same as the SVG shown.

Start with [Rect](Rect.md), then read [Common attributes](Common.md).

| Shape | Description |
| ----- | ----------- |
| [Rect](Rect.md) | Rectangle, optionally rounded |
| [Circle](Circle.md) | Circle |
| [Ellipse](Ellipse.md) | Ellipse |
| [Line](Line.md) | Line, or arrow between shapes |
| [Polyline](Polyline.md) | Open series of lines |
| [Polygon](Polygon.md) | Closed shape from points |
| [Path](Path.md) | Curves, arcs and any SVG path |
| [Text](Text.md) | Text |
| [Group](Group.md) | Container for other shapes |
| [Layer](Layer.md) | A group for one part of the drawing, at the top level only |
| [Clip](Clip.md) | Show only part of a shape (`clip` + `clip-path`) |
| [Gradient](Gradient.md) | A color blend, used as `fill` / `stroke` (`gradient` + `stop`) |
| [Pattern](Pattern.md) | Hatching, a cross-hatch, a grid or dots, used as `fill` / `stroke` |
| [Common](Common.md) | Attributes shared by all shapes |

## Conventions in these docs

- Examples assume `canvas(width=400, height=200)`.
- The SVG shown is the content inside `<svg width="400" height="200">`. Percent values are shown already converted to pixels.
- `x` / `y` are always the top-left of a shape's bounding box. (`cx` / `cy` are available for circle and ellipse.)
- `OPEN` marks a decision that is not made yet.

## Open decisions found while writing these docs

- Default look when no fill or stroke is given: follow SVG (black fill), or a diagram-friendly default.
- `x` / `y` as top-left for circle and ellipse (SVG uses the center).
- Points in `polyline` / `polygon` / `path`: relative to the shape or to the frame.
- Line attach rule between shapes (center to center, cut at the border).
- Whether a missing `ry` copies `rx`.
