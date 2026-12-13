import { z } from 'zod';
import { hiveHubAlertPreferencesSchema } from '../hivehub/hivehub.schema';
import { PASSWORD_MIN_LENGTH } from '../auth/auth.schema';
import { countryCodeSchema } from '../common/country.schema';

// Base user schema (extends the one in auth)
export const userResponseSchema = z.object({
  id: z.string(),
  email: z.email(),
  name: z.string().nullable(),
  role: z.enum(['USER', 'ADMIN']),
  passwordChangeRequired: z.boolean(),
  /** ISO 3166-1 alpha-2 code, inferred from the user's apiaries or set by them. */
  country: countryCodeSchema.nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// Change password schema
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(
      PASSWORD_MIN_LENGTH,
      `New password must be at least ${PASSWORD_MIN_LENGTH} characters`,
    ),
});

// Admin reset password schema
export const adminResetPasswordSchema = z.object({
  tempPassword: z
    .string()
    .min(
      PASSWORD_MIN_LENGTH,
      `Temporary password must be at least ${PASSWORD_MIN_LENGTH} characters`,
    ),
});

// User preferences schema
export const userPreferencesSchema = z.object({
  language: z.string().optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
  dateFormat: z.enum(['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD']).optional(),
  weekStartsOn: z.enum(['monday', 'sunday']).optional(),
  timeFormat: z.enum(['12h', '24h']).optional(),
  units: z.enum(['metric', 'imperial']).optional(),
  emailNotifications: z.boolean().optional(),
  pushNotifications: z.boolean().optional(),
  inspectionReminders: z.boolean().optional(),
  harvestReminders: z.boolean().optional(),

  // Email alerts for HiveHub insights (swarm, robbing, queenless, …) on the
  // user's HiveHub devices. Replaces the old HivePal-side `swarmAlert` check.
  hiveHubAlerts: hiveHubAlertPreferencesSchema.optional(),
});

// Update user info schema
export const updateUserInfoSchema = z.object({
  name: z.string().optional(),
  email: z.email().optional(),
  /** Null clears the country. */
  country: countryCodeSchema.nullable().optional(),
});

// DTO Classes for Swagger/NestJS - using declare to avoid initialization
export declare class UserResponseDto {
  id: string;
  email: string;
  name: string | null;
  role: 'USER' | 'ADMIN';
  passwordChangeRequired: boolean;
  country: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export declare class ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}

export declare class AdminResetPasswordDto {
  tempPassword: string;
}

export declare class UpdateUserInfoDto {
  name?: string;
  email?: string;
  country?: string | null;
}

// Type exports
export type UserResponse = z.infer<typeof userResponseSchema>;
export type ChangePassword = z.infer<typeof changePasswordSchema>;
export type AdminResetPassword = z.infer<typeof adminResetPasswordSchema>;
export type UserPreferences = z.infer<typeof userPreferencesSchema>;
export type UpdateUserInfo = z.infer<typeof updateUserInfoSchema>;

export type UserPreferencesDto = z.infer<typeof userPreferencesSchema>;
