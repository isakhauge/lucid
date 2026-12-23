import { expect, test } from "bun:test";
import { problems } from "../src/release/pictures";

const layers = new Map([["ask", 7], ["git", 0]]);

test("a picture with every Skill Domain on its Layer has no problems", () => {
  expect(problems([{ id: "ask", layer: "Layer 7", cut: false }, { id: "git", layer: "Layer 0", cut: false }], layers)).toEqual([]);
});

test("a Skill Domain that is absent, on another Layer, cut off or not registered is named", () => {
  expect(problems([{ id: "ask", layer: "Layer 6", cut: false }, { id: "old", layer: "Layer 1", cut: false }], layers)).toEqual([
    "ask is on Layer 6, not on Layer 7", "git is not in the picture", "old is not in layers.yaml",
  ]);
  expect(problems([{ id: "ask", layer: "", cut: false }, { id: "git", layer: "Layer 0", cut: true }], layers)).toEqual([
    "ask is on no Layer, not on Layer 7", "the name of git is cut off",
  ]);
});
