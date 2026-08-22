import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const styles = fs.readFileSync(path.resolve(import.meta.dirname, "..", "index.css"), "utf8");

describe("escala do título do leitor", () => {
  it("reduz o teto editorial em desktop sem retirar a escala fluida", () => {
    expect(styles).toContain(".reader-next-document h1{font-size:clamp(40px,4.4vw,60px)}");
  });

  it("usa uma escala móvel menor e legível para títulos longos", () => {
    expect(styles).toContain("@media(max-width:767px){.reader-next-document h1{font-size:clamp(36px,10.5vw,43px)}}");
  });
});
