import { describe, expect, test } from "vitest";
import { getStripePrice } from "@/lib/stripe";

describe("Billing Utils", () => {
  describe("getStripePrice", () => {
    test("EUR cents (10.00 → 1000)", () => {
      expect(getStripePrice(10.00, "EUR")).toBe(1000);
    });

    test("USD cents (5.99 → 599)", () => {
      expect(getStripePrice(5.99, "USD")).toBe(599);
    });

    test("zero-decimal JPY (500 → 500)", () => {
      expect(getStripePrice(500, "JPY")).toBe(500);
    });

    test("zero amounts (0 → 0)", () => {
      expect(getStripePrice(0, "USD")).toBe(0);
      expect(getStripePrice(0, "JPY")).toBe(0);
    });

    test("rounding (10.999 → 1100)", () => {
      expect(getStripePrice(10.999, "USD")).toBe(1100);
    });
  });
});
