import { describe, expect, test } from "vitest";
import { validateCustomFieldSchema } from "@/features/members/custom-fields";

describe("Custom Fields Validation", () => {
  describe("validateCustomFieldSchema", () => {
    test("text: string ok", () => {
      expect(validateCustomFieldSchema("text", "hello")).toBe(true);
    });

    test("text: number reject", () => {
      expect(validateCustomFieldSchema("text", 123)).toBe(false);
    });

    test("number: number ok", () => {
      expect(validateCustomFieldSchema("number", 42)).toBe(true);
    });

    test("number: string reject", () => {
      expect(validateCustomFieldSchema("number", "42")).toBe(false);
    });

    test("date: ISO ok", () => {
      expect(validateCustomFieldSchema("date", "2023-10-25")).toBe(true);
      expect(validateCustomFieldSchema("date", "2023-10-25T10:00:00Z")).toBe(true);
    });

    test("date: garbage reject", () => {
      expect(validateCustomFieldSchema("date", "not-a-date")).toBe(false);
      expect(validateCustomFieldSchema("date", "2023/10/25")).toBe(false);
    });

    test("boolean: true/false ok", () => {
      expect(validateCustomFieldSchema("boolean", true)).toBe(true);
      expect(validateCustomFieldSchema("boolean", false)).toBe(true);
    });

    test("boolean: string reject", () => {
      expect(validateCustomFieldSchema("boolean", "true")).toBe(false);
    });

    test("select: valid option ok", () => {
      expect(validateCustomFieldSchema("select", "Option A", ["Option A", "Option B"])).toBe(true);
    });

    test("select: invalid option reject", () => {
      expect(validateCustomFieldSchema("select", "Option C", ["Option A", "Option B"])).toBe(false);
    });

    test("unknown type: false", () => {
      // @ts-expect-error Testing invalid type
      expect(validateCustomFieldSchema("unknown", "value")).toBe(false);
    });
  });
});
