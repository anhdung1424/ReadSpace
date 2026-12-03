import { z } from 'zod'

import { vi } from '@/i18n/vi'

const t = vi.auth.validation

export const loginSchema = z.object({
  email: z.string().trim().email(t.email),
  password: z.string().min(1, t.passwordRequired),
})

// Mirrors the server's password validators where they can be checked client-side;
// the server remains authoritative (common-password and similarity checks).
export const registerSchema = z.object({
  display_name: z.string().trim().min(1, t.displayName).max(80),
  email: z.string().trim().email(t.email),
  password: z
    .string()
    .min(8, t.passwordMin)
    .refine((v) => !/^\d+$/.test(v), t.passwordNumeric),
})

export type LoginValues = z.infer<typeof loginSchema>
export type RegisterValues = z.infer<typeof registerSchema>
