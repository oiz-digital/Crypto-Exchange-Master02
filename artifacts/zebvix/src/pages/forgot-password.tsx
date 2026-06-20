import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "wouter";
import { useForgotPassword } from "@workspace/api-client-react";
import { AuthLayout } from "@/components/layout";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle } from "lucide-react";
import { useState } from "react";

const schema = z.object({
  email: z.string().email("Valid email is required"),
});

type Values = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const forgotPassword = useForgotPassword();
  const [sent, setSent] = useState(false);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });

  function onSubmit(values: Values) {
    forgotPassword.mutate(
      { data: { email: values.email } },
      {
        onSuccess: () => {
          setSent(true);
        },
        onError: () => {
          toast({ title: "Error", description: "Something went wrong. Please try again.", variant: "destructive" });
        },
      }
    );
  }

  return (
    <AuthLayout>
      {sent ? (
        <div className="text-center" data-testid="text-sent-confirmation">
          <CheckCircle size={40} className="text-primary mx-auto mb-4" />
          <h1 className="text-xl font-bold text-foreground mb-2">Check your email</h1>
          <p className="text-sm text-muted-foreground mb-6">
            We&apos;ve sent a password reset link to your email address.
          </p>
          <Link href="/login">
            <Button variant="outline" className="w-full" data-testid="button-back-login">
              Back to sign in
            </Button>
          </Link>
        </div>
      ) : (
        <>
          <h1 className="text-xl font-bold text-foreground mb-1" data-testid="text-forgot-title">
            Reset password
          </h1>
          <p className="text-sm text-muted-foreground mb-6">
            Enter your email and we&apos;ll send a reset link
          </p>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        placeholder="you@example.com"
                        data-testid="input-email"
                        autoComplete="email"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                className="w-full"
                disabled={forgotPassword.isPending}
                data-testid="button-submit"
              >
                {forgotPassword.isPending ? <Loader2 size={16} className="animate-spin mr-2" /> : null}
                Send reset link
              </Button>
            </form>
          </Form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            <Link href="/login">
              <span className="text-primary hover:underline cursor-pointer" data-testid="link-back-login">
                Back to sign in
              </span>
            </Link>
          </p>
        </>
      )}
    </AuthLayout>
  );
}
