import { describe, it, expect } from "vitest";
import { categoryForAqi, clampAqi } from "@/lib/engine/aqi";

describe("aqi category engine", () => {
  it("clamps negative and non-finite values to 0", () => {
    expect(clampAqi(-10)).toBe(0);
    expect(clampAqi(Number.NaN)).toBe(0);
    expect(categoryForAqi(-25).id).toBe("good");
  });

  it("maps every US AQI boundary accurately", () => {
    expect(categoryForAqi(0).id).toBe("good");
    expect(categoryForAqi(50).id).toBe("good");
    expect(categoryForAqi(50).rank).toBe(0);

    expect(categoryForAqi(51).id).toBe("moderate");
    expect(categoryForAqi(100).id).toBe("moderate");
    expect(categoryForAqi(100).rank).toBe(1);

    expect(categoryForAqi(101).id).toBe("unhealthy-for-sensitive-groups");
    expect(categoryForAqi(150).id).toBe("unhealthy-for-sensitive-groups");
    expect(categoryForAqi(150).rank).toBe(2);

    expect(categoryForAqi(151).id).toBe("unhealthy");
    expect(categoryForAqi(200).id).toBe("unhealthy");
    expect(categoryForAqi(200).rank).toBe(3);

    expect(categoryForAqi(201).id).toBe("very-unhealthy");
    expect(categoryForAqi(300).id).toBe("very-unhealthy");
    expect(categoryForAqi(300).rank).toBe(4);

    expect(categoryForAqi(301).id).toBe("hazardous");
    expect(categoryForAqi(500).id).toBe("hazardous");
    expect(categoryForAqi(500).rank).toBe(5);
  });
});
