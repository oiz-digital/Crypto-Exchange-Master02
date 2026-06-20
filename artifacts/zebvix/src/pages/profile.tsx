import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useGetMe, useUpdateProfile, useChangePassword, getGetMeQueryKey } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, User, Shield, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const profileSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  phone: z.string().optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "Min 8 characters"),
  confirmPassword: z.string(),
}).refine((v) => v.newPassword === v.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof passwordSchema>;

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  banned: "bg-red-500/10 text-red-400 border-red-500/20",
  pending: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  suspended: "bg-orange-500/10 text-orange-400 border-orange-500/20",
};

const KYC_COLORS: Record<string, string> = {
  none: "bg-muted text-muted-foreground",
  pending: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  verified: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  rejected: "bg-red-500/10 text-red-400 border-red-500/20",
};

export default function ProfilePage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"profile" | "security">("profile");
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
      <div className="p-6 max-w-2xl mx-auto space-y-6">
        <h1 className="text-xl font-bold" data-testid="text-profile-title">Profile</h1>

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 rounded" />
            <Skeleton className="h-40 rounded" />
          </div>
        ) : user ? (
          <>
            <div className="border border-border rounded p-4 bg-card flex items-center gap-4" data-testid="card-user-info">
              <div className="w-12 h-12 rounded bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                {user.firstName.charAt(0)}{user.lastName.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold" data-testid="text-user-name">{user.firstName} {user.lastName}</div>
                <div className="text-xs text-muted-foreground" data-testid="text-user-email">{user.email}</div>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium", STATUS_COLORS[user.status] ?? STATUS_COLORS.active)} data-testid="badge-status">
                  {user.status}
                </span>
                <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium", KYC_COLORS[user.kycStatus] ?? KYC_COLORS.none)} data-testid="badge-kyc">
                  KYC: {user.kycStatus}
                </span>
              </div>
            </div>

            <div className="flex gap-0 border-b border-border">
              {[
                { id: "profile" as const, icon: User, label: "Profile" },
                { id: "security" as const, icon: Shield, label: "Security" },
              ].map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={cn(
                    "px-4 py-2 text-sm font-medium border-b-2 -mb-px flex items-center gap-1.5 transition-colors",
                    activeTab === id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                  data-testid={`tab-${id}`}
                >
                  <Icon size={13} />
                  {label}
                </button>
              ))}
            </div>

            {activeTab === "profile" && (
              <div className="border border-border rounded p-5 bg-card">
                <h2 className="text-sm font-semibold mb-4">Edit profile</h2>
                <Form {...profileForm}>
                  <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        control={profileForm.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>First name</FormLabel>
                            <FormControl>
                              <Input {...field} data-testid="input-first-name" />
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
                            <FormLabel>Last name</FormLabel>
                            <FormControl>
                              <Input {...field} data-testid="input-last-name" />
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
                          <FormLabel>Phone <span className="text-muted-foreground/60">(optional)</span></FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="+1234567890" data-testid="input-phone" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex items-center gap-2">
                      <Badge variant={user.emailVerified ? "secondary" : "destructive"} className="text-xs">
                        {user.emailVerified ? <CheckCircle size={10} className="mr-1" /> : null}
                        Email {user.emailVerified ? "verified" : "unverified"}
                      </Badge>
                    </div>
                    <Button type="submit" disabled={updateProfile.isPending} data-testid="button-save-profile">
                      {updateProfile.isPending ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
                      Save changes
                    </Button>
                  </form>
                </Form>
              </div>
            )}

            {activeTab === "security" && (
              <div className="border border-border rounded p-5 bg-card">
                <h2 className="text-sm font-semibold mb-4">Change password</h2>
                <Form {...passwordForm}>
                  <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="space-y-4">
                    <FormField
                      control={passwordForm.control}
                      name="currentPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Current password</FormLabel>
                          <FormControl>
                            <Input {...field} type="password" placeholder="••••••••" data-testid="input-current-password" />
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
                          <FormLabel>New password</FormLabel>
                          <FormControl>
                            <Input {...field} type="password" placeholder="Min 8 characters" data-testid="input-new-password" />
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
                          <FormLabel>Confirm new password</FormLabel>
                          <FormControl>
                            <Input {...field} type="password" placeholder="Repeat password" data-testid="input-confirm-password" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button type="submit" disabled={changePassword.isPending} data-testid="button-change-password">
                      {changePassword.isPending ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
                      Update password
                    </Button>
                  </form>
                </Form>
              </div>
            )}
          </>
        ) : null}
      </div>
    </AppLayout>
  );
}
