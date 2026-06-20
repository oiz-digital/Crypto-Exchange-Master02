import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useLocation } from "wouter";
import { useResetPassword } from "@workspace/api-client-react";
import { AuthLayout } from "@/components/layout";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle } from "lucide-react";
import { useState } from "react";

const schema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((v) => v.password === v.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type Values = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [location] = useLocation();
  const { toast } = useToast();
  const resetPassword = useResetPassword();
  const [done, setDone] = useState(false);

  const token = new URLSearchParams(location.split("?")[1] ?? "").get("token") ?? "";

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  function onSubmit(values: Values) {
    if (!token) {
      toast({ title: "Invalid link", description: "No reset token found.", variant: "destructive" });
      return;
    }
    resetPassword.mutate(
      { data: { token, password: values.password } },
      {
        onSuccess: () => setDone(true),
        onError: () => {
          toast({ title: "Error", description: "Reset link may be expired.", variant: "destructive" });
        },
      }
    );
  }

  return (
    <AuthLayout>
      {done ? (
        <div className="text-center" data-testid="text-reset-done">
          <CheckCircle size={40} className="text-primary mx-auto mb-4" />
          <h1 className="text-xl font-bold text-foreground mb-2">Password updated</h1>
          <p className="text-sm text-muted-foreground mb-6">
            Your password has been reset successfully.
          </p>
          <Link href="/login">
            <Button className="w-full" data-testid="button-go-login">Sign in</Button>
          </Link>
        </div>
      ) : (
        <>
          <h1 className="text-xl font-bold text-foreground mb-1" data-testid="text-reset-title">
            New password
          </h1>
          <p className="text-sm text-muted-foreground mb-6">
            Choose a strong password for your account
          </p>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New password</FormLabel>
                    <FormControl>
                      <Input {...field} type="password" placeholder="Min 8 characters" data-testid="input-password" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm password</FormLabel>
                    <FormControl>
                      <Input {...field} type="password" placeholder="Repeat password" data-testid="input-confirm-password" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={resetPassword.isPending} data-testid="button-submit">
                {resetPassword.isPending ? <Loader2 size={16} className="animate-spin mr-2" /> : null}
                Reset password
              </Button>
            </form>
          </Form>
        </>
      )}
    </AuthLayout>
  );
}
