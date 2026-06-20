import { pgTable, text, boolean, integer, real, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const generalSettingsTable = pgTable("general_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteName: text("site_name").notNull().default("Zebvix"),
  siteUrl: text("site_url").notNull().default("https://zebvix.com"),
  supportEmail: text("support_email").notNull().default("support@zebvix.com"),
  defaultCurrency: text("default_currency").notNull().default("USD"),
  defaultLanguage: text("default_language").notNull().default("en"),
  maintenanceMode: boolean("maintenance_mode").notNull().default(false),
  maintenanceMessage: text("maintenance_message"),
  registrationEnabled: boolean("registration_enabled").notNull().default(true),
  kycRequired: boolean("kyc_required").notNull().default(false),
  // USDT ↔ INR exchange rate
  usdtInrRate: real("usdt_inr_rate").notNull().default(100.5),
  usdtInrRateMin: real("usdt_inr_rate_min").notNull().default(100),
  usdtInrRateMax: real("usdt_inr_rate_max").notNull().default(101),
  usdtInrRateMode: text("usdt_inr_rate_mode").notNull().default("auto"), // 'manual' | 'auto'
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const securitySettingsTable = pgTable("security_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  jwtExpirySeconds: integer("jwt_expiry_seconds").notNull().default(3600),
  refreshTokenExpiryDays: integer("refresh_token_expiry_days").notNull().default(30),
  maxLoginAttempts: integer("max_login_attempts").notNull().default(5),
  lockoutDurationMinutes: integer("lockout_duration_minutes").notNull().default(15),
  twoFactorRequired: boolean("two_factor_required").notNull().default(false),
  ipWhitelist: text("ip_whitelist"),
  allowedOrigins: text("allowed_origins"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const emailSettingsTable = pgTable("email_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  smtpHost: text("smtp_host"),
  smtpPort: integer("smtp_port").default(587),
  smtpUser: text("smtp_user"),
  smtpPassword: text("smtp_password"),
  smtpSecure: boolean("smtp_secure").notNull().default(true),
  fromName: text("from_name").default("Zebvix"),
  fromEmail: text("from_email"),
  replyTo: text("reply_to"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const smsSettingsTable = pgTable("sms_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  provider: text("provider").default("twilio"),
  apiKey: text("api_key"),
  apiSecret: text("api_secret"),
  fromNumber: text("from_number"),
  otpLength: integer("otp_length").notNull().default(6),
  otpExpiryMinutes: integer("otp_expiry_minutes").notNull().default(10),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const apiSettingsTable = pgTable("api_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  baseUrl: text("base_url"),
  corsOrigins: text("cors_origins"),
  rateLimitRequests: integer("rate_limit_requests").notNull().default(100),
  rateLimitWindowSeconds: integer("rate_limit_window_seconds").notNull().default(60),
  accessTokenExpiryMinutes: integer("access_token_expiry_minutes").notNull().default(60),
  refreshTokenExpiryDays: integer("refresh_token_expiry_days").notNull().default(30),
  swaggerEnabled: boolean("swagger_enabled").notNull().default(true),
  apiLogsEnabled: boolean("api_logs_enabled").notNull().default(true),
  ipWhitelist: text("ip_whitelist"),
  apiVersion: text("api_version").notNull().default("v1"),
  webhookSecret: text("webhook_secret"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const brandingSettingsTable = pgTable("branding_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  logoUrl: text("logo_url"),
  faviconUrl: text("favicon_url"),
  primaryColor: text("primary_color").notNull().default("#6366f1"),
  secondaryColor: text("secondary_color").notNull().default("#8b5cf6"),
  accentColor: text("accent_color").notNull().default("#06b6d4"),
  fontFamily: text("font_family").notNull().default("Inter"),
  tagline: text("tagline").default("Trade the future"),
  footerText: text("footer_text").default("© 2025 Zebvix. All rights reserved."),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertGeneralSettingsSchema = createInsertSchema(generalSettingsTable).omit({ id: true, updatedAt: true });
export type InsertGeneralSettings = z.infer<typeof insertGeneralSettingsSchema>;
export type GeneralSettings = typeof generalSettingsTable.$inferSelect;
