"use client";

import * as React from "react";
import { useState, useEffect, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { onboardClub } from "./actions";

const formSchema = z
  .object({
    clubName: z.string().min(1, "Club name is required"),
    subdomain: z
      .string()
      .min(1, "Subdomain is required")
      .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, "Must be lowercase, URL-safe, no spaces"),
    address: z.string().optional(),
    registrationNumber: z.string().optional(),
    adminName: z.string().min(1, "Admin name is required"),
    adminEmail: z.string().email("Invalid email address"),
    adminPassword: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
    termsAccepted: z.boolean().refine((val) => val === true, "You must accept the terms"),
    dpaAccepted: z.boolean().refine((val) => val === true, "You must accept the DPA"),
    privacyAccepted: z.boolean().refine((val) => val === true, "You must accept the privacy policy"),
  })
  .refine((data) => data.adminPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type FormValues = z.infer<typeof formSchema>;

export default function OnboardingPage() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [subdomainAvailable, setSubdomainAvailable] = useState<boolean | null>(null);
  const [checkingSubdomain, setCheckingSubdomain] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      clubName: "",
      subdomain: "",
      address: "",
      registrationNumber: "",
      adminName: "",
      adminEmail: "",
      adminPassword: "",
      confirmPassword: "",
      termsAccepted: false,
      dpaAccepted: false,
      privacyAccepted: false,
    },
    mode: "onChange",
  });

  const subdomainValue = form.watch("subdomain");

  useEffect(() => {
    if (!subdomainValue || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(subdomainValue)) {
      setSubdomainAvailable(null);
      return;
    }

    const timer = setTimeout(async () => {
      setCheckingSubdomain(true);
      try {
        const res = await fetch(`/api/clubs/check-subdomain?subdomain=${subdomainValue}`);
        const data = await res.json();
        setSubdomainAvailable(data.available);
      } catch {
        setSubdomainAvailable(null);
      } finally {
        setCheckingSubdomain(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [subdomainValue]);

  const nextStep = async () => {
    let fieldsToValidate: (keyof FormValues)[] = [];
    if (step === 1) {
      fieldsToValidate = ["clubName", "subdomain", "address", "registrationNumber"];
      if (subdomainAvailable === false) {
        form.setError("subdomain", { message: "Subdomain is already taken" });
        return;
      }
    } else if (step === 2) {
      fieldsToValidate = ["adminName", "adminEmail", "adminPassword", "confirmPassword"];
    } else if (step === 3) {
      fieldsToValidate = ["termsAccepted", "dpaAccepted", "privacyAccepted"];
    }

    const isValid = await form.trigger(fieldsToValidate);
    if (isValid) {
      setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
    }
  };

  const prevStep = () => {
    setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
  };

  const onSubmit = (values: FormValues) => {
    setError(null);
    startTransition(async () => {
      const result = await onboardClub(values);
      if (result.error) {
        setError(result.error);
      } else {
        setStep(4);
      }
    });
  };

  return (
    <div className="container max-w-2xl py-10">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex flex-col items-center">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full border-2 ${
                  step >= i
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-muted bg-background text-muted-foreground"
                }`}
              >
                {i}
              </div>
              <span className="mt-2 text-xs font-medium text-muted-foreground">
                {i === 1 && "Club Info"}
                {i === 2 && "Admin"}
                {i === 3 && "Terms"}
                {i === 4 && "Done"}
              </span>
            </div>
          ))}
        </div>
        <div className="relative mt-2">
          <div className="absolute top-1/2 left-0 h-0.5 w-full -translate-y-1/2 bg-muted" />
          <div
            className="absolute top-1/2 left-0 h-0.5 -translate-y-1/2 bg-primary transition-all duration-300"
            style={{ width: `${((step - 1) / 3) * 100}%` }}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {step === 1 && "Club Information"}
            {step === 2 && "Admin Account"}
            {step === 3 && "Agreements"}
            {step === 4 && "Welcome Aboard!"}
          </CardTitle>
          <CardDescription>
            {step === 1 && "Tell us about your sports club."}
            {step === 2 && "Create the primary administrator account."}
            {step === 3 && "Please review and accept our terms."}
            {step === 4 && "Your club has been successfully created."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === 4 ? (
            <div className="flex flex-col items-center justify-center space-y-4 py-10 text-center">
              <CheckCircle2 className="h-16 w-16 text-primary" />
              <h2 className="text-2xl font-bold">{form.getValues("clubName")} is ready!</h2>
              <p className="text-muted-foreground">
                Check your email ({form.getValues("adminEmail")}) to verify your account.
              </p>
              <Link href="/sign-in" className={buttonVariants({ className: "mt-4" })}>
                Go to Sign In
              </Link>
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                {step === 1 && (
                  <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4">
                    <FormField
                      control={form.control}
                      name="clubName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Club Name *</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Springfield Tennis Club" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="subdomain"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Subdomain *</FormLabel>
                          <FormControl>
                            <div className="flex items-center space-x-2">
                              <Input placeholder="springfield-tennis" {...field} />
                              <span className="text-muted-foreground">.sportsclub.com</span>
                            </div>
                          </FormControl>
                          <div className="mt-1 flex items-center space-x-2 text-sm">
                            {checkingSubdomain && (
                              <span className="flex items-center text-muted-foreground">
                                <Loader2 className="mr-1 h-3 w-3 animate-spin" /> Checking...
                              </span>
                            )}
                            {!checkingSubdomain && subdomainAvailable === true && (
                              <span className="flex items-center text-green-600">
                                <CheckCircle2 className="mr-1 h-3 w-3" /> Available
                              </span>
                            )}
                            {!checkingSubdomain && subdomainAvailable === false && (
                              <span className="flex items-center text-destructive">
                                <XCircle className="mr-1 h-3 w-3" /> Not available
                              </span>
                            )}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="address"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Address</FormLabel>
                          <FormControl>
                            <Input placeholder="123 Main St, Springfield" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="registrationNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Registration Number</FormLabel>
                          <FormControl>
                            <Input placeholder="Optional" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4">
                    <FormField
                      control={form.control}
                      name="adminName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name *</FormLabel>
                          <FormControl>
                            <Input placeholder="John Doe" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="adminEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email Address *</FormLabel>
                          <FormControl>
                            <Input type="email" placeholder="john@example.com" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="adminPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Password *</FormLabel>
                          <FormControl>
                            <Input type="password" {...field} />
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
                          <FormLabel>Confirm Password *</FormLabel>
                          <FormControl>
                            <Input type="password" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4">
                    <FormField
                      control={form.control}
                      name="termsAccepted"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                          <FormControl>
                            <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>Terms of Service *</FormLabel>
                            <FormDescription>
                              I agree to the Terms of Service.
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="dpaAccepted"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                          <FormControl>
                            <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>Data Processing Agreement *</FormLabel>
                            <FormDescription>
                              I agree to the Data Processing Agreement.
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="privacyAccepted"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                          <FormControl>
                            <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>Privacy Policy *</FormLabel>
                            <FormDescription>
                              I agree to the Privacy Policy.
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    {error && (
                      <div className="text-sm font-medium text-destructive">{error}</div>
                    )}
                  </div>
                )}
              </form>
            </Form>
          )}
        </CardContent>
        {step < 4 && (
          <CardFooter className="flex justify-between">
            <Button variant="outline" onClick={prevStep} disabled={step === 1 || isPending}>
              Back
            </Button>
            {step < 3 ? (
              <Button onClick={nextStep}>Next</Button>
            ) : (
              <Button onClick={form.handleSubmit(onSubmit)} disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Club
              </Button>
            )}
          </CardFooter>
        )}
      </Card>
    </div>
  );
}
