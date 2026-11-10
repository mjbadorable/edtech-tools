import { z } from "zod";

export const registrationSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email()),
    password: z
      .string()
      .min(8)
      .regex(/[A-Z]/)
      .regex(/[a-z]/)
      .regex(/[0-9]/),
    confirmPassword: z.string(),
    role: z.enum(["student", "teacher", "admin"]).default("student"),
    displayName: z.string().trim().min(2).max(50),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
