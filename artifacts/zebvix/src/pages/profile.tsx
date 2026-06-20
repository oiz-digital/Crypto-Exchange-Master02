import { useState, useRef, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useGetMe,
  useUpdateProfile,
  useChangePassword,
  getGetMeQueryKey,
  type User,
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import {
  User as UserIcon,
  Shield,
  Bell,
  Palette,
  Link,
  Key,
  Users,
  HelpCircle,
  FileText,
  Info,
  LogOut,
  Camera,
  Copy,
  Check,
  ChevronRight,
  Smartphone,
  Lock,
  Mail,
  Phone,
  Globe,
  Clock,
  MapPin,
  Activity,
  TrendingUp,
  Award,
  Fingerprint,
  QrCode,
  MonitorSmartphone,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Star,
  Zap,
  Share2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Settings,
  BarChart3,
  Calendar,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";

// ─── Schemas ──────────────────────────────────────────────────────────────────

const profileSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  phone: z.string().optional(),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(8, "Minimum 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof passwordSchema>;

// ─── Section config ───────────────────────────────────────────────────────────

const SECTIONS = [
  { id: "overview", icon: UserIcon, label: "Overview" },
  { id: "personal", icon: Settings, label: "Personal Info" },
  { id: "security", icon: Shield, label: "Security" },
  { id: "kyc", icon: ShieldCheck, label: "Verification" },
  { id: "notifications", icon: Bell, label: "Notifications" },
  { id: "appearance", icon: Palette, label: "Appearance" },
  { id: "connected", icon: Link, label: "Connected Accounts" },
  { id: "api", icon: Key, label: "API Management" },
  { id: "referral", icon: Users, label: "Referral" },
  { id: "privacy", icon: Eye, label: "Privacy" },
  { id: "support", icon: HelpCircle, label: "Support" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

// ─── Utility components ───────────────────────────────────────────────────────

function SectionCard({
  title,
  description,
  icon: Icon,
  children,
  className,
}: {
  title: string;
  description?: string;
  icon?: typeof UserIcon;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card overflow-hidden",
        className
      )}
    >
      {(title || description) && (
        <div className="px-6 py-4 border-b border-border flex items-center gap-3">
          {Icon && (
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Icon size={15} className="text-primary" />
            </div>
          )}
          <div>
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            {description && (
              <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
            )}
          </div>
        </div>
      )}
      <div className="p-6">{children}</div>
    </div>
  );
}

function RowItem({
  label,
  value,
  action,
  badge,
  status,
  icon: Icon,
}: {
  label: string;
  value?: string;
  action?: string;
  badge?: { text: string; variant: "success" | "warning" | "error" | "neutral" };
  status?: "verified" | "unverified" | "pending";
  icon?: typeof UserIcon;
}) {
  const badgeClasses = {
    success: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    warning: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    error: "bg-red-500/10 text-red-400 border-red-500/20",
    neutral: "bg-muted text-muted-foreground border-border",
  };

  const statusIcons = {
    verified: <CheckCircle2 size={12} className="text-emerald-400" />,
    unverified: <XCircle size={12} className="text-red-400" />,
    pending: <AlertTriangle size={12} className="text-yellow-400" />,
  };

  return (
    <div className="flex items-center justify-between py-3.5 group">
      <div className="flex items-center gap-3 min-w-0">
        {Icon && (
          <div className="w-7 h-7 rounded-md bg-muted flex items-center justify-center flex-shrink-0">
            <Icon size={13} className="text-muted-foreground" />
          </div>
        )}
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{label}</div>
          {value && (
            <div className="text-sm font-medium text-foreground truncate">{value}</div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0 ml-3">
        {status && statusIcons[status]}
        {badge && (
          <span className={cn("text-[10px] px-2 py-0.5 rounded-full border font-medium", badgeClasses[badge.variant])}>
            {badge.text}
          </span>
        )}
        {action && (
          <button className="text-xs text-primary hover:text-primary/80 font-medium transition-colors opacity-0 group-hover:opacity-100">
            {action}
          </button>
        )}
        {action && <ChevronRight size={13} className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />}
      </div>
    </div>
  );
}

function PlaceholderCard({
  icon: Icon,
  title,
  description,
  badge,
}: {
  icon: typeof UserIcon;
  title: string;
  description: string;
  badge?: string;
}) {
  return (
    <div className="rounded-lg border border-dashed border-border/60 p-6 flex flex-col items-center text-center gap-3 bg-muted/20">
      <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
        <Icon size={20} className="text-muted-foreground" />
      </div>
      <div>
        <div className="text-sm font-medium text-foreground flex items-center justify-center gap-2">
          {title}
          {badge && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold tracking-wide">
              {badge}
            </span>
          )}
        </div>
        <div className="text-xs text-muted-foreground mt-1 max-w-[220px]">{description}</div>
      </div>
    </div>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 flex items-start gap-3 hover:border-primary/20 transition-colors">
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0", color ?? "bg-primary/10")}>
        <Icon size={16} className={color ? "text-white" : "text-primary"} />
      </div>
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-base font-bold text-foreground truncate">{value}</div>
        {sub && <div className="text-[10px] text-muted-foreground/70 truncate">{sub}</div>}
      </div>
    </div>
  );
}

// ─── Toggle Row ───────────────────────────────────────────────────────────────

function ToggleRow({
  label,
  description,
  checked,
  onCheckedChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between py-3">
      <div className="min-w-0 mr-4">
        <div className="text-sm font-medium text-foreground">{label}</div>
        {description && <div className="text-xs text-muted-foreground mt-0.5">{description}</div>}
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

// ─── Copy button ──────────────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      onClick={copy}
      className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
      title="Copy"
    >
      {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
    </button>
  );
}

// ─── Security Score ───────────────────────────────────────────────────────────

function SecurityScore({ score }: { score: number }) {
  const color =
    score >= 80 ? "text-emerald-400" : score >= 50 ? "text-yellow-400" : "text-red-400";
  const barColor =
    score >= 80 ? "bg-emerald-500" : score >= 50 ? "bg-yellow-500" : "bg-red-500";
  const label = score >= 80 ? "Strong" : score >= 50 ? "Fair" : "Weak";
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Security Score</span>
        <span className={cn("text-sm font-bold", color)}>
          {score}/100 · {label}
        </span>
      </div>
      <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all duration-700", barColor)}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}

// ─── Avatar ───────────────────────────────────────────────────────────────────

function Avatar({
  name,
  size = "lg",
}: {
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const sizes = {
    sm: "w-8 h-8 text-sm",
    md: "w-10 h-10 text-base",
    lg: "w-16 h-16 text-xl",
    xl: "w-20 h-20 text-2xl",
  };
  return (
    <div
      className={cn(
        "rounded-full bg-gradient-to-br from-primary/30 to-primary/10 border-2 border-primary/20 flex items-center justify-center font-bold text-primary",
        sizes[size]
      )}
    >
      {initials}
    </div>
  );
}

// ─── Overview Section ─────────────────────────────────────────────────────────

function OverviewSection({ user }: { user: User }) {
  const fullName = `${user.firstName} ${user.lastName}`;
  const uid = user.id.slice(0, 8).toUpperCase();
  const referralCode = `ZBV-${user.id.slice(-6).toUpperCase()}`;
  const memberSince = new Date(user.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const kycScore = user.kycStatus === "verified" ? 40 : 0;
  const emailScore = user.emailVerified ? 20 : 0;
  const securityScore = 40 + kycScore + emailScore;

  const kycColors: Record<string, { label: string; variant: "success" | "warning" | "error" | "neutral" }> = {
    verified: { label: "Verified", variant: "success" },
    pending: { label: "Pending", variant: "warning" },
    rejected: { label: "Rejected", variant: "error" },
    none: { label: "Unverified", variant: "neutral" },
  };
  const kyc = kycColors[user.kycStatus] ?? kycColors.none;

  return (
    <div className="space-y-5">
      {/* Profile hero card */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="h-20 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent relative">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_hsl(var(--primary)/0.15)_0%,_transparent_70%)]" />
        </div>
        <div className="px-6 pb-6 -mt-10 relative">
          <div className="flex items-end justify-between mb-4">
            <div className="relative">
              <Avatar name={fullName} size="xl" />
              <button className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-primary flex items-center justify-center border-2 border-card hover:bg-primary/80 transition-colors">
                <Camera size={12} className="text-primary-foreground" />
              </button>
            </div>
            <div className="flex gap-2 mb-1">
              <span className={cn("text-[10px] px-2 py-1 rounded-full border font-medium",
                user.status === "active" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"
              )}>
                {user.status}
              </span>
              <span className={cn("text-[10px] px-2 py-1 rounded-full border font-medium", kyc.variant === "success" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : kyc.variant === "warning" ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/20" : "bg-muted text-muted-foreground border-border")}>
                KYC {kyc.label}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="text-xl font-bold text-foreground">{fullName}</div>
              <div className="text-sm text-muted-foreground">{user.email}</div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">User ID</div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-mono font-medium text-foreground">{uid}…</span>
                  <CopyButton text={user.id} />
                </div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Member Since</div>
                <div className="text-xs font-medium text-foreground">{memberSince}</div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Referral Code</div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-mono font-medium text-primary">{referralCode}</span>
                  <CopyButton text={referralCode} />
                </div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Account Level</div>
                <div className="flex items-center gap-1">
                  <Star size={11} className="text-yellow-400 fill-yellow-400" />
                  <span className="text-xs font-medium text-foreground">
                    {user.kycStatus === "verified" ? "Level 2" : "Level 1"}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <SecurityScore score={securityScore} />
            </div>
          </div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <StatCard icon={BarChart3} label="Total Trades" value="—" sub="Lifetime" />
        <StatCard icon={Calendar} label="Account Created" value={memberSince} />
        <StatCard icon={Clock} label="Last Login" value="Just now" sub="This session" />
        <StatCard icon={MonitorSmartphone} label="Login Devices" value="1" sub="Active now" />
        <StatCard icon={ShieldCheck} label="Security Score" value={`${securityScore}/100`} sub={securityScore >= 80 ? "Strong" : securityScore >= 50 ? "Fair" : "Improve"} color={securityScore >= 80 ? "bg-emerald-500" : securityScore >= 50 ? "bg-yellow-500" : "bg-red-500"} />
        <StatCard icon={Award} label="Verification" value={kyc.label} sub={user.kycStatus === "verified" ? "Full access" : "Limited"} color={user.kycStatus === "verified" ? "bg-emerald-500" : "bg-yellow-500"} />
      </div>
    </div>
  );
}

// ─── Personal Info Section ────────────────────────────────────────────────────

function PersonalSection({
  user,
  updateProfile,
  profileForm,
  onSubmit,
}: {
  user: User;
  updateProfile: ReturnType<typeof useUpdateProfile>;
  profileForm: ReturnType<typeof useForm<ProfileValues>>;
  onSubmit: (v: ProfileValues) => void;
}) {
  return (
    <div className="space-y-5">
      <SectionCard title="Personal Information" description="Your basic profile details" icon={UserIcon}>
        <Form {...profileForm}>
          <form onSubmit={profileForm.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={profileForm.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs text-muted-foreground">First Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="First name" data-testid="input-first-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={profileForm.control}
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs text-muted-foreground">Last Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Last name" data-testid="input-last-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={profileForm.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">
                    Mobile Number <span className="text-muted-foreground/50">(optional)</span>
                  </FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="+1 234 567 8900" data-testid="input-phone" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="submit"
              disabled={updateProfile.isPending}
              data-testid="button-save-profile"
              className="w-full sm:w-auto"
            >
              {updateProfile.isPending && (
                <Loader2 size={13} className="animate-spin mr-1.5" />
              )}
              Save Changes
            </Button>
          </form>
        </Form>
      </SectionCard>

      <SectionCard title="Account Details" description="Read-only account information" icon={Info}>
        <div className="divide-y divide-border">
          <RowItem icon={Mail} label="Email Address" value={user.email}
            badge={user.emailVerified ? { text: "Verified", variant: "success" } : { text: "Unverified", variant: "error" }}
            status={user.emailVerified ? "verified" : "unverified"}
          />
          <RowItem icon={Phone} label="Mobile Number" value={user.phone ?? "Not set"} action="Add" />
          <RowItem icon={Globe} label="Country" value="Not specified" action="Set" />
          <RowItem icon={Globe} label="Language" value="English (US)" action="Change" />
          <RowItem icon={Clock} label="Timezone" value="UTC+0 · Coordinated Universal Time" action="Change" />
          <RowItem icon={MapPin} label="Region" value="Global" action="Set" />
        </div>
      </SectionCard>
    </div>
  );
}

// ─── Security Section ─────────────────────────────────────────────────────────

function SecuritySection({
  user,
  changePassword,
  passwordForm,
  onSubmit,
}: {
  user: User;
  changePassword: ReturnType<typeof useChangePassword>;
  passwordForm: ReturnType<typeof useForm<PasswordValues>>;
  onSubmit: (v: PasswordValues) => void;
}) {
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const kycScore = user.kycStatus === "verified" ? 40 : 0;
  const emailScore = user.emailVerified ? 20 : 0;
  const securityScore = 40 + kycScore + emailScore;

  return (
    <div className="space-y-5">
      {/* Security overview */}
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <ShieldCheck size={16} className="text-primary" />
            </div>
            <div>
              <div className="text-sm font-semibold">Security Center</div>
              <div className="text-xs text-muted-foreground">Protect your account</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-primary">{securityScore}</div>
            <div className="text-[10px] text-muted-foreground">/ 100</div>
          </div>
        </div>
        <SecurityScore score={securityScore} />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
          {[
            { label: "Password", done: true },
            { label: "Email", done: user.emailVerified },
            { label: "2FA", done: false },
            { label: "KYC", done: user.kycStatus === "verified" },
          ].map(({ label, done }) => (
            <div key={label} className={cn("rounded-lg p-2.5 text-center border text-xs font-medium", done ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-muted/50 border-border text-muted-foreground")}>
              {done ? <CheckCircle2 size={11} className="inline mr-1" /> : <XCircle size={11} className="inline mr-1" />}
              {label}
            </div>
          ))}
        </div>
      </div>

      {/* Password change */}
      <SectionCard title="Change Password" description="Use a strong password you don't use elsewhere" icon={Lock}>
        <Form {...passwordForm}>
          <form onSubmit={passwordForm.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={passwordForm.control}
              name="currentPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">Current Password</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        {...field}
                        type={showCurrent ? "text" : "password"}
                        placeholder="••••••••"
                        className="pr-9"
                        data-testid="input-current-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrent(!showCurrent)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showCurrent ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={passwordForm.control}
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">New Password</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        {...field}
                        type={showNew ? "text" : "password"}
                        placeholder="Minimum 8 characters"
                        className="pr-9"
                        data-testid="input-new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew(!showNew)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={passwordForm.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">Confirm New Password</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="password"
                      placeholder="Repeat password"
                      data-testid="input-confirm-password"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="submit"
              disabled={changePassword.isPending}
              data-testid="button-change-password"
            >
              {changePassword.isPending && (
                <Loader2 size={13} className="animate-spin mr-1.5" />
              )}
              Update Password
            </Button>
          </form>
        </Form>
      </SectionCard>

      {/* 2FA & Auth */}
      <SectionCard title="Two-Factor Authentication" description="Add an extra layer of security" icon={Smartphone}>
        <div className="space-y-3">
          <PlaceholderCard
            icon={Smartphone}
            title="Google Authenticator"
            description="Use the Google Authenticator app to generate one-time codes"
            badge="SOON"
          />
          <PlaceholderCard
            icon={Fingerprint}
            title="Passkey / Biometrics"
            description="Sign in with Face ID, Touch ID, or hardware security keys"
            badge="SOON"
          />
        </div>
      </SectionCard>

      {/* Devices & Sessions */}
      <SectionCard title="Active Sessions" description="Devices currently signed in to your account" icon={MonitorSmartphone}>
        <div className="rounded-lg border border-border overflow-hidden">
          <div className="px-4 py-3 flex items-center justify-between bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center">
                <Activity size={13} className="text-primary" />
              </div>
              <div>
                <div className="text-xs font-medium text-foreground">Current Browser</div>
                <div className="text-[10px] text-muted-foreground">This session · Just now</div>
              </div>
            </div>
            <span className="text-[10px] px-2 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
              Active
            </span>
          </div>
        </div>
        <div className="mt-4">
          <PlaceholderCard
            icon={MonitorSmartphone}
            title="Device Management"
            description="See all devices and sessions, revoke access remotely"
            badge="SOON"
          />
        </div>
      </SectionCard>

      {/* Login history */}
      <SectionCard title="Login History" description="Recent account access activity" icon={Clock}>
        <PlaceholderCard
          icon={Clock}
          title="Login History"
          description="Track recent logins, IP addresses, and geographic locations"
          badge="SOON"
        />
      </SectionCard>
    </div>
  );
}

// ─── KYC Section ──────────────────────────────────────────────────────────────

function KYCSection({ user }: { user: User }) {
  const steps = [
    { label: "Email Verified", done: user.emailVerified },
    { label: "Identity Submitted", done: user.kycStatus !== "none" },
    { label: "Identity Verified", done: user.kycStatus === "verified" },
  ];
  const completedSteps = steps.filter((s) => s.done).length;
  const progressPct = Math.round((completedSteps / steps.length) * 100);

  return (
    <div className="space-y-5">
      <SectionCard title="KYC Verification" description="Verify your identity to unlock full account features" icon={ShieldCheck}>
        <div className="space-y-5">
          {/* Status banner */}
          {user.kycStatus === "verified" ? (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-4 flex items-center gap-3">
              <CheckCircle2 size={20} className="text-emerald-400 flex-shrink-0" />
              <div>
                <div className="text-sm font-semibold text-emerald-400">Identity Verified</div>
                <div className="text-xs text-emerald-400/70">Your account has full trading access</div>
              </div>
            </div>
          ) : user.kycStatus === "pending" ? (
            <div className="rounded-lg bg-yellow-500/10 border border-yellow-500/20 p-4 flex items-center gap-3">
              <AlertTriangle size={20} className="text-yellow-400 flex-shrink-0" />
              <div>
                <div className="text-sm font-semibold text-yellow-400">Verification Pending</div>
                <div className="text-xs text-yellow-400/70">We're reviewing your documents — usually 1–3 business days</div>
              </div>
            </div>
          ) : user.kycStatus === "rejected" ? (
            <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-4 flex items-center gap-3">
              <XCircle size={20} className="text-red-400 flex-shrink-0" />
              <div>
                <div className="text-sm font-semibold text-red-400">Verification Rejected</div>
                <div className="text-xs text-red-400/70">Please resubmit with clearer documents</div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-muted/50 border border-border p-4 flex items-center gap-3">
              <ShieldAlert size={20} className="text-muted-foreground flex-shrink-0" />
              <div>
                <div className="text-sm font-semibold text-foreground">Not Verified</div>
                <div className="text-xs text-muted-foreground">Complete KYC to increase withdrawal limits</div>
              </div>
            </div>
          )}

          {/* Progress steps */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Verification Progress</span>
              <span>{completedSteps}/{steps.length} steps</span>
            </div>
            <Progress value={progressPct} className="h-1.5" />
            <div className="space-y-2 pt-2">
              {steps.map(({ label, done }, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className={cn("w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-bold",
                    done ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground border border-border"
                  )}>
                    {done ? <Check size={10} /> : i + 1}
                  </div>
                  <span className={cn("text-xs", done ? "text-foreground" : "text-muted-foreground")}>{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Benefits by level */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { level: "Level 1", limit: "$2,000/day", features: ["Spot trading", "Basic withdrawals", "Email support"], active: true },
              { level: "Level 2", limit: "$50,000/day", features: ["Full trading", "Fiat on/off ramp", "Priority support"], active: user.kycStatus === "verified" },
            ].map(({ level, limit, features, active }) => (
              <div key={level} className={cn("rounded-lg border p-4", active ? "border-primary/30 bg-primary/5" : "border-border bg-muted/20")}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-foreground">{level}</span>
                  {active && <CheckCircle2 size={12} className="text-primary" />}
                </div>
                <div className="text-[10px] text-muted-foreground mb-2">{limit} withdrawal limit</div>
                {features.map((f) => (
                  <div key={f} className="text-[10px] text-muted-foreground flex items-center gap-1.5 mt-1">
                    <div className="w-1 h-1 rounded-full bg-primary/50" />
                    {f}
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Upload placeholder */}
          {user.kycStatus === "none" || user.kycStatus === "rejected" ? (
            <PlaceholderCard
              icon={FileText}
              title="Upload Documents"
              description="Submit government-issued ID and proof of address to verify your identity"
              badge="SOON"
            />
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}

// ─── Notifications Section ────────────────────────────────────────────────────

function NotificationsSection() {
  const [prefs, setPrefs] = useState({
    emailTrades: true,
    emailSecurity: true,
    emailNews: false,
    emailMarketing: false,
    smsTrades: false,
    smsAlerts: true,
    pushAll: true,
    pushPrice: true,
    inAppAll: true,
    inAppChat: false,
  });

  const toggle = (key: keyof typeof prefs) =>
    setPrefs((p) => ({ ...p, [key]: !p[key] }));

  return (
    <div className="space-y-5">
      {[
        {
          title: "Email Notifications",
          description: "Delivered to your registered email",
          icon: Mail,
          items: [
            { key: "emailTrades" as const, label: "Trade Confirmations", description: "Order fills, executions, and cancellations" },
            { key: "emailSecurity" as const, label: "Security Alerts", description: "Login attempts, password changes, withdrawals" },
            { key: "emailNews" as const, label: "Market News", description: "Market updates and exchange announcements" },
            { key: "emailMarketing" as const, label: "Promotions & Offers", description: "New features, trading competitions, bonuses" },
          ],
        },
        {
          title: "SMS Notifications",
          description: "Text messages to your mobile number",
          icon: Phone,
          items: [
            { key: "smsTrades" as const, label: "Trade Alerts", description: "Large order fills and significant price movements" },
            { key: "smsAlerts" as const, label: "Security SMS", description: "2FA codes and critical account alerts" },
          ],
        },
        {
          title: "Push Notifications",
          description: "Browser and mobile push notifications",
          icon: Bell,
          items: [
            { key: "pushAll" as const, label: "All Push Notifications", description: "Enable push notifications globally" },
            { key: "pushPrice" as const, label: "Price Alerts", description: "Notify when a price hits your target" },
          ],
        },
        {
          title: "In-App Notifications",
          description: "Alerts shown inside the platform",
          icon: Activity,
          items: [
            { key: "inAppAll" as const, label: "All In-App Alerts", description: "System messages, trade updates, announcements" },
            { key: "inAppChat" as const, label: "Support Messages", description: "Replies from the support team" },
          ],
        },
      ].map(({ title, description, icon, items }) => (
        <SectionCard key={title} title={title} description={description} icon={icon}>
          <div className="divide-y divide-border">
            {items.map(({ key, label, description: desc }) => (
              <ToggleRow
                key={key}
                label={label}
                description={desc}
                checked={prefs[key]}
                onCheckedChange={() => toggle(key)}
              />
            ))}
          </div>
        </SectionCard>
      ))}
    </div>
  );
}

// ─── Appearance Section ───────────────────────────────────────────────────────

function AppearanceSection() {
  const [theme, setTheme] = useState<"dark" | "light" | "system">("dark");
  const [accent, setAccent] = useState("cyan");

  const accents = [
    { id: "cyan", color: "hsl(170 100% 45%)", label: "Cyan" },
    { id: "blue", color: "hsl(217 91% 60%)", label: "Blue" },
    { id: "violet", color: "hsl(263 70% 60%)", label: "Violet" },
    { id: "rose", color: "hsl(350 89% 60%)", label: "Rose" },
    { id: "amber", color: "hsl(38 92% 50%)", label: "Amber" },
    { id: "emerald", color: "hsl(142 71% 45%)", label: "Emerald" },
  ];

  return (
    <div className="space-y-5">
      <SectionCard title="Theme" description="Choose your preferred display theme" icon={Palette}>
        <div className="grid grid-cols-3 gap-3">
          {(["dark", "light", "system"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTheme(t)}
              className={cn(
                "rounded-lg border p-4 flex flex-col items-center gap-2 transition-all",
                theme === t
                  ? "border-primary bg-primary/5"
                  : "border-border bg-muted/20 hover:border-primary/30"
              )}
            >
              <div className={cn("w-10 h-7 rounded-md border overflow-hidden flex",
                t === "dark" ? "bg-zinc-900 border-zinc-700" :
                t === "light" ? "bg-zinc-100 border-zinc-300" :
                "bg-gradient-to-r from-zinc-900 to-zinc-100 border-border"
              )}>
                <div className={cn("w-1/3 h-full", t === "dark" ? "bg-zinc-800" : t === "light" ? "bg-zinc-200" : "bg-zinc-800")} />
              </div>
              <span className="text-xs font-medium capitalize text-foreground">{t}</span>
              {theme === t && <CheckCircle2 size={11} className="text-primary" />}
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Accent Color" description="Personalize the platform highlight color" icon={Palette}>
        <div className="grid grid-cols-6 gap-3">
          {accents.map(({ id, color, label }) => (
            <button
              key={id}
              onClick={() => setAccent(id)}
              title={label}
              className={cn(
                "aspect-square rounded-full border-2 transition-all",
                accent === id ? "border-white scale-110" : "border-transparent scale-100 hover:scale-105"
              )}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
        <div className="mt-4 text-xs text-muted-foreground">
          Selected: <span className="text-foreground font-medium capitalize">{accent}</span>
          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-muted">Preview only — full theme support coming soon</span>
        </div>
      </SectionCard>

      <SectionCard title="Display Preferences" description="Chart and trading view settings" icon={BarChart3}>
        <div className="divide-y divide-border">
          <ToggleRow label="Compact Mode" description="Reduce spacing for more information density" checked={false} onCheckedChange={() => {}} />
          <ToggleRow label="Animated Charts" description="Enable smooth chart animations" checked={true} onCheckedChange={() => {}} />
          <ToggleRow label="Show Balance in USD" description="Display portfolio values in US dollars" checked={true} onCheckedChange={() => {}} />
        </div>
      </SectionCard>
    </div>
  );
}

// ─── Connected Accounts Section ───────────────────────────────────────────────

function ConnectedSection() {
  return (
    <div className="space-y-5">
      <SectionCard title="Connected Accounts" description="Link external accounts for faster login" icon={Link}>
        <div className="space-y-3">
          {[
            { name: "Google", icon: "G", bg: "bg-red-500/10 text-red-400 border-red-500/20" },
            { name: "Apple", icon: "", bg: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20" },
          ].map(({ name, icon, bg }) => (
            <div key={name} className="flex items-center justify-between p-4 rounded-lg border border-border bg-muted/20 hover:bg-muted/40 transition-colors">
              <div className="flex items-center gap-3">
                <div className={cn("w-8 h-8 rounded-full border flex items-center justify-center text-sm font-bold", bg)}>
                  {icon}
                </div>
                <div>
                  <div className="text-sm font-medium text-foreground">{name}</div>
                  <div className="text-[10px] text-muted-foreground">Not connected</div>
                </div>
              </div>
              <Button variant="outline" size="sm" className="text-xs h-7">
                Connect
              </Button>
            </div>
          ))}
        </div>
        <div className="mt-3 p-3 rounded-lg bg-muted/30 text-xs text-muted-foreground flex items-start gap-2">
          <Info size={12} className="text-muted-foreground flex-shrink-0 mt-0.5" />
          OAuth sign-in integration is coming soon. Currently only email/password authentication is supported.
        </div>
      </SectionCard>
    </div>
  );
}

// ─── API Management Section ───────────────────────────────────────────────────

function APISection() {
  return (
    <div className="space-y-5">
      <SectionCard title="API Management" description="Create and manage API keys for programmatic access" icon={Key}>
        <PlaceholderCard
          icon={Key}
          title="API Key Management"
          description="Generate read-only or full-access API keys for bots and integrations. Supports REST and WebSocket."
          badge="COMING SOON"
        />
      </SectionCard>
      <SectionCard title="WebSocket Access" description="Stream real-time market data" icon={Activity}>
        <div className="rounded-lg bg-muted/30 p-4 font-mono text-xs text-muted-foreground space-y-1">
          <div className="text-primary">wss://zebvix.replit.app/ws</div>
          <div>{"// Subscribe to order book"}</div>
          <div>{'{"type":"subscribe","channel":"orderbook:BTCUSDT"}'}</div>
          <div className="mt-2 text-[10px] text-muted-foreground/60">Public channels available now. Auth channels require API key.</div>
        </div>
      </SectionCard>
    </div>
  );
}

// ─── Referral Section ─────────────────────────────────────────────────────────

function ReferralSection({ user }: { user: User }) {
  const referralCode = `ZBV-${user.id.slice(-6).toUpperCase()}`;
  const referralLink = `https://zebvix.app/register?ref=${referralCode}`;

  return (
    <div className="space-y-5">
      <SectionCard title="Your Referral Code" description="Share Zebvix and earn rewards" icon={Users}>
        <div className="space-y-4">
          <div className="rounded-lg bg-gradient-to-r from-primary/10 to-primary/5 border border-primary/20 p-5 text-center">
            <div className="text-xs text-muted-foreground mb-1">Referral Code</div>
            <div className="text-3xl font-bold font-mono text-primary tracking-widest mb-3">{referralCode}</div>
            <div className="flex items-center justify-center gap-2">
              <CopyButton text={referralCode} />
              <span className="text-xs text-muted-foreground">Click to copy</span>
            </div>
          </div>

          <div>
            <div className="text-xs text-muted-foreground mb-1.5">Invite Link</div>
            <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/40 border border-border">
              <div className="flex-1 text-xs font-mono text-muted-foreground truncate">{referralLink}</div>
              <CopyButton text={referralLink} />
              <button className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
                <Share2 size={13} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <PlaceholderCard icon={QrCode} title="QR Code" description="Generate a shareable QR code for your referral link" badge="SOON" />
            <PlaceholderCard icon={TrendingUp} title="Referral Stats" description="Track signups, deposits, and earned commissions" badge="SOON" />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Referral Rewards" description="How you earn with each referral" icon={Star}>
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            { step: "1", label: "Share Link", icon: Share2 },
            { step: "2", label: "Friend Signs Up", icon: Users },
            { step: "3", label: "You Earn", icon: Zap },
          ].map(({ step, label, icon: Icon }) => (
            <div key={step} className="rounded-lg bg-muted/30 border border-border p-3">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                <Icon size={14} className="text-primary" />
              </div>
              <div className="text-[10px] text-muted-foreground/60 mb-0.5">Step {step}</div>
              <div className="text-xs font-medium text-foreground">{label}</div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

// ─── Privacy Section ──────────────────────────────────────────────────────────

function PrivacySection() {
  const [prefs, setPrefs] = useState({
    publicProfile: false,
    showBalance: false,
    activityStatus: true,
    analyticsOptIn: true,
    dataSharing: false,
  });
  const toggle = (key: keyof typeof prefs) => setPrefs((p) => ({ ...p, [key]: !p[key] }));

  return (
    <div className="space-y-5">
      <SectionCard title="Privacy Settings" description="Control your data and visibility" icon={Eye}>
        <div className="divide-y divide-border">
          <ToggleRow label="Public Profile" description="Allow other users to see your profile" checked={prefs.publicProfile} onCheckedChange={() => toggle("publicProfile")} />
          <ToggleRow label="Show Balance" description="Display your balance in leaderboards and public stats" checked={prefs.showBalance} onCheckedChange={() => toggle("showBalance")} />
          <ToggleRow label="Activity Status" description="Show when you were last active" checked={prefs.activityStatus} onCheckedChange={() => toggle("activityStatus")} />
          <ToggleRow label="Analytics & Improvements" description="Help us improve Zebvix by sharing usage data" checked={prefs.analyticsOptIn} onCheckedChange={() => toggle("analyticsOptIn")} />
          <ToggleRow label="Data Sharing with Partners" description="Share anonymized data with exchange partners" checked={prefs.dataSharing} onCheckedChange={() => toggle("dataSharing")} />
        </div>
      </SectionCard>

      <SectionCard title="Data & Account" description="Manage your account data" icon={FileText}>
        <div className="space-y-3">
          {[
            { label: "Download My Data", description: "Export all your account data as a CSV or JSON file", icon: RefreshCw, badge: "SOON" },
            { label: "Delete Account", description: "Permanently delete your account and all associated data", icon: XCircle, danger: true },
          ].map(({ label, description, icon: Icon, badge, danger }) => (
            <div key={label} className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-muted/30 transition-colors">
              <div className="flex items-center gap-3">
                <Icon size={15} className={danger ? "text-destructive" : "text-muted-foreground"} />
                <div>
                  <div className={cn("text-sm font-medium", danger ? "text-destructive" : "text-foreground")}>{label}</div>
                  <div className="text-xs text-muted-foreground">{description}</div>
                </div>
              </div>
              {badge ? (
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-semibold">{badge}</span>
              ) : (
                <ChevronRight size={14} className="text-muted-foreground" />
              )}
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

// ─── Support Section ──────────────────────────────────────────────────────────

function SupportSection({ logout }: { logout: () => void }) {
  const links = [
    { label: "Help Center & FAQ", description: "Browse answers to common questions", icon: HelpCircle, href: "#" },
    { label: "Contact Support", description: "Open a ticket or live chat", icon: Mail, href: "#" },
    { label: "Terms of Service", description: "Read our full terms and conditions", icon: FileText, href: "#" },
    { label: "Privacy Policy", description: "How we handle your personal data", icon: Eye, href: "#" },
    { label: "About Zebvix", description: "Version 1.0.0 · Built with ♥", icon: Info, href: "#" },
  ];

  return (
    <div className="space-y-5">
      <SectionCard title="Support & Resources" description="Get help and learn about Zebvix" icon={HelpCircle}>
        <div className="space-y-1">
          {links.map(({ label, description, icon: Icon, href }) => (
            <a
              key={label}
              href={href}
              className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/40 transition-colors group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                <Icon size={14} className="text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-foreground">{label}</div>
                <div className="text-xs text-muted-foreground">{description}</div>
              </div>
              <ExternalLink size={12} className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </a>
          ))}
        </div>
      </SectionCard>

      <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-5">
        <div className="flex items-center gap-3 mb-3">
          <LogOut size={16} className="text-destructive" />
          <div>
            <div className="text-sm font-semibold text-destructive">Sign Out</div>
            <div className="text-xs text-muted-foreground">You'll be returned to the login page</div>
          </div>
        </div>
        <Button
          variant="destructive"
          onClick={logout}
          className="w-full"
          data-testid="button-logout-profile"
        >
          <LogOut size={14} className="mr-2" />
          Sign Out of Zebvix
        </Button>
      </div>
    </div>
  );
}

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function ProfileSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-48 rounded-xl" />
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const { toast } = useToast();
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const [activeSection, setActiveSection] = useState<SectionId>("overview");

  const { data: user, isLoading } = useGetMe();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: {
      firstName: user?.firstName ?? "",
      lastName: user?.lastName ?? "",
      phone: user?.phone ?? "",
    },
  });

  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  function onProfileSubmit(values: ProfileValues) {
    updateProfile.mutate(
      { data: { firstName: values.firstName, lastName: values.lastName, phone: values.phone || undefined } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          toast({ title: "Profile updated" });
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to update profile", variant: "destructive" });
        },
      }
    );
  }

  function onPasswordSubmit(values: PasswordValues) {
    changePassword.mutate(
      { data: { currentPassword: values.currentPassword, newPassword: values.newPassword } },
      {
        onSuccess: () => {
          passwordForm.reset();
          toast({ title: "Password changed successfully" });
        },
        onError: () => {
          toast({ title: "Error", description: "Incorrect current password", variant: "destructive" });
        },
      }
    );
  }

  return (
    <AppLayout>
      <div className="min-h-full flex flex-col md:flex-row">
        {/* Section sidebar */}
        <aside className="md:w-52 flex-shrink-0 border-b md:border-b-0 md:border-r border-border bg-card/50 md:sticky md:top-0 md:h-[calc(100vh-0px)] md:overflow-y-auto">
          <div className="p-3">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-3 py-2">
              Account
            </div>
            <nav className="space-y-0.5">
              {SECTIONS.map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  onClick={() => setActiveSection(id)}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all text-left",
                    activeSection === id
                      ? "bg-primary/10 text-primary border border-primary/15"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  )}
                  data-testid={`nav-section-${id}`}
                >
                  <Icon size={14} className={activeSection === id ? "text-primary" : ""} />
                  {label}
                </button>
              ))}
            </nav>
            <Separator className="my-3" />
            <button
              onClick={logout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-all"
              data-testid="button-sidebar-logout"
            >
              <LogOut size={14} />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 min-w-0 p-4 md:p-6">
          <div className="max-w-2xl mx-auto">
            {/* Section header */}
            <div className="mb-6">
              <h1 className="text-lg font-bold text-foreground" data-testid="text-profile-title">
                {SECTIONS.find((s) => s.id === activeSection)?.label}
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Manage your Zebvix account settings
              </p>
            </div>

            {isLoading ? (
              <ProfileSkeleton />
            ) : user ? (
              <>
                {activeSection === "overview" && <OverviewSection user={user} />}
                {activeSection === "personal" && (
                  <PersonalSection
                    user={user}
                    updateProfile={updateProfile}
                    profileForm={profileForm}
                    onSubmit={onProfileSubmit}
                  />
                )}
                {activeSection === "security" && (
                  <SecuritySection
                    user={user}
                    changePassword={changePassword}
                    passwordForm={passwordForm}
                    onSubmit={onPasswordSubmit}
                  />
                )}
                {activeSection === "kyc" && <KYCSection user={user} />}
                {activeSection === "notifications" && <NotificationsSection />}
                {activeSection === "appearance" && <AppearanceSection />}
                {activeSection === "connected" && <ConnectedSection />}
                {activeSection === "api" && <APISection />}
                {activeSection === "referral" && <ReferralSection user={user} />}
                {activeSection === "privacy" && <PrivacySection />}
                {activeSection === "support" && <SupportSection logout={logout} />}
              </>
            ) : null}
          </div>
        </main>
      </div>
    </AppLayout>
  );
}
