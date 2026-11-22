import { beforeEach, describe, expect, it } from "vitest";
import { createFixtureLoader } from "@tests/fixtures/loader";

describe("fixture loader", () => {
  const fixture = createFixtureLoader({ rows: ["baseline"] });

  beforeEach(() => fixture.reset());

  it("returns an isolated copy and resets to its baseline", () => {
    fixture.load().rows.push("temporary");

    expect(fixture.load()).toEqual({ rows: ["baseline"] });
    fixture.reset();
    expect(fixture.load()).toEqual({ rows: ["baseline"] });
  });
});
