import monokai from "@shikijs/themes/monokai";

// Align Java tokens with the reference theme's Chroma Monokai palette.
const java = (scope, foreground) => ({ scope, settings: { foreground, fontStyle: "" } });
export const theme = {
  ...monokai,
  tokenColors: [
    ...monokai.tokenColors,
    java(
      [
        "source.java storage.modifier",
        "source.java keyword.control",
        "storage.type.primitive.java",
      ],
      "#66D9EF",
    ),
    java(["source.java entity.name.type", "entity.name.function.java"], "#A6E22E"),
    java(
      [
        "storage.type.java",
        "storage.type.generic.java",
        "entity.other.inherited-class.java",
        "variable.parameter.java",
      ],
      "#F8F8F2",
    ),
    java(["punctuation.bracket.angle.java"], "#F92672"),
  ],
};
