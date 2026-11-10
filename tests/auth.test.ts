import { describe, it, expect } from "vitest";
import { registrationSchema } from "../src/auth";

// Assumed spec (defaults, confirm or correct):
// - email: valid, trimmed, lowercased
// - password: min 8 chars, at least one upper, one lower, one digit
// - confirmPassword: must equal password
// - role: "student" | "teacher" | "admin", defaults to "student"
// - displayName: trimmed, 2-50 chars

const valid = {
  email: "Jane@Example.com",
  password: "Passw0rdOK",
  confirmPassword: "Passw0rdOK",
  displayName: "Jane Doe",
};

const issuePaths = (input: unknown) => {
  const r = registrationSchema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
};

describe("registrationSchema", () => {
  it("accepts a valid registration", () => {
    expect(registrationSchema.safeParse(valid).success).toBe(true);
  });

  it("trims and lowercases email", () => {
    const r = registrationSchema.safeParse({ ...valid, email: "  Jane@Example.COM " });
    expect(r.success && r.data.email).toBe("jane@example.com");
  });

  it("rejects an invalid email", () => {
    expect(issuePaths({ ...valid, email: "not-an-email" })).toContain("email");
  });

  it("rejects a password shorter than 8 characters", () => {
    const p = "Pa5s";
    expect(issuePaths({ ...valid, password: p, confirmPassword: p })).toContain("password");
  });

  it.each([
    ["no uppercase", "passw0rdok"],
    ["no lowercase", "PASSW0RDOK"],
    ["no digit", "PasswordOK"],
  ])("rejects a password with %s", (_label, p) => {
    expect(issuePaths({ ...valid, password: p, confirmPassword: p })).toContain("password");
  });

  it("rejects when confirmPassword does not match password", () => {
    expect(issuePaths({ ...valid, confirmPassword: "Different1" })).toContain("confirmPassword");
  });

  it("defaults role to student", () => {
    const r = registrationSchema.safeParse(valid);
    expect(r.success && r.data.role).toBe("student");
  });

  it("accepts teacher and admin roles", () => {
    for (const role of ["teacher", "admin"]) {
      expect(registrationSchema.safeParse({ ...valid, role }).success).toBe(true);
    }
  });

  it("rejects an unknown role", () => {
    expect(issuePaths({ ...valid, role: "superuser" })).toContain("role");
  });

  it("rejects displayName outside 2-50 characters", () => {
    expect(issuePaths({ ...valid, displayName: "J" })).toContain("displayName");
    expect(issuePaths({ ...valid, displayName: "x".repeat(51) })).toContain("displayName");
  });

  it("trims displayName", () => {
    const r = registrationSchema.safeParse({ ...valid, displayName: "  Jane  " });
    expect(r.success && r.data.displayName).toBe("Jane");
  });

  it("rejects missing required fields", () => {
    const paths = issuePaths({});
    expect(paths).toEqual(expect.arrayContaining(["email", "password", "displayName"]));
  });
});
