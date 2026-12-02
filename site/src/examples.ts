// The example drawings' text, bundled into the page by esbuild (`.zyxd` files load as text).
import first from "../../examples/01_first_example.zyxd";
import shapes from "../../examples/09_shapes.zyxd";
import wireframe from "../../examples/07_app_wireframe.zyxd";
import journey from "../../examples/10_heros_journey.zyxd";
import panda from "../../examples/12_teddy.zyxd";
import kingfisher from "../../examples/11_kingfisher.zyxd";
import landscape from "../../examples/13_basic_landscape.zyxd";
import palace from "../../examples/14_architecture.zyxd";
import paths from "../../examples/18_path_demo.zyxd";
import logo from "../../examples/04_zoey_nyxx_logo.zyxd";
import patterns from "../examples/patterns.zyxd";
import { EXAMPLES, type Example } from "./examples-list.js";

const TEXT: Record<string, string> = { first, shapes, patterns, wireframe, journey, panda, kingfisher, landscape, palace, paths, logo };

/** The examples with their text, in menu order. */
export const EXAMPLE_TEXT: readonly (Example & { text: string })[] = EXAMPLES.map((e) => ({ ...e, text: TEXT[e.id] ?? "" }));
