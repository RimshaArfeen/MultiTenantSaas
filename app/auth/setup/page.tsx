// app/auth/setup/page.tsx
"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";

function CompanySetupContent() {
     const router = useRouter();
     const { data: session, status, update } = useSession();
     const [isLoading, setIsLoading] = useState(false);
     const [error, setError] = useState<string | null>(null);

     // Redirect if not authenticated or already has company
     useEffect(() => {
          if (status === "unauthenticated") {
               router.push("/auth?mode=signin");
               return;
          }

          // If user already has a company, redirect to dashboard
          if (status === "authenticated" && session?.user?.companyId) {
               router.push("/dashboard");
               return;
          }
     }, [status, session, router]);

     const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          setIsLoading(true);
          setError(null);

          const formData = new FormData(e.currentTarget);
          const name = formData.get("companyName") as string;
          const currency = formData.get("currency") as string;
          const country = formData.get("country") as string;

          try {
               const response = await fetch("/api/company/setup", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name, currency, country }),
               });

               const data = await response.json();

               if (!response.ok) {
                    throw new Error(data.error || "Failed to set up company");
               }

               // Rewrites the login cookie with the new companyId
               await update();
               window.location.assign("/dashboard");
          } catch (err) {
               setError(err instanceof Error ? err.message : "An unexpected error occurred");
               setIsLoading(false);
          }
     };

     if (status === "loading") {
          return (
               <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)]">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-800 dark:border-white border-t-transparent" />
               </div>
          );
     }

     // Show loading while redirecting
     if (status === "authenticated" && session?.user?.companyId) {
          return (
               <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)]">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-800 dark:border-white border-t-transparent" />
               </div>
          );
     }

     return (
          <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)] p-4">
               <div className="w-full max-w-md">
                    <div className="text-center mb-8">
                         <div className="flex items-center justify-center gap-2 mb-4">
                              <div className="h-8 w-8 rounded-md bg-neutral-900 dark:bg-white" />
                              <span className="text-lg font-bold tracking-tight">MultiTenant SaaS</span>
                         </div>
                         <h1 className="text-2xl font-bold tracking-tight mb-2">
                              Set up your company
                         </h1>
                         <p className="text-sm text-neutral-500 dark:text-neutral-400">
                              Tell us about your business to get started
                         </p>
                    </div>

                    {error && (
                         <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                         </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                         {/* Company Name */}
                         <div className="space-y-1.5">
                              <label htmlFor="companyName" className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                   Company Name
                              </label>
                              <input
                                   id="companyName"
                                   name="companyName"
                                   type="text"
                                   placeholder="Acme Corp"
                                   required
                                   disabled={isLoading}
                                   className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 px-3.5 py-2.5 text-sm outline-hidden focus:border-neutral-900 dark:focus:border-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              />
                         </div>

                         {/* Currency */}
                         <div className="space-y-1.5">
                              <label htmlFor="currency" className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                   Currency
                              </label>
                              <select
                                   id="currency"
                                   name="currency"
                                   required
                                   disabled={isLoading}
                                   className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 px-3.5 py-2.5 text-sm outline-hidden focus:border-neutral-900 dark:focus:border-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                   <option value="">Select currency</option>
                                   <option value="USD">USD - US Dollar</option>
                                   <option value="EUR">EUR - Euro</option>
                                   <option value="GBP">GBP - British Pound</option>
                                   <option value="CAD">CAD - Canadian Dollar</option>
                                   <option value="AUD">AUD - Australian Dollar</option>
                                   <option value="PKR">PKR - Pakistani Rupee</option>
                              </select>
                         </div>

                         {/* Country */}
                         <div className="space-y-1.5">
                              <label htmlFor="country" className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                   Country
                              </label>
                              <input
                                   id="country"
                                   name="country"
                                   type="text"
                                   placeholder="United States"
                                   required
                                   disabled={isLoading}
                                   className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 px-3.5 py-2.5 text-sm outline-hidden focus:border-neutral-900 dark:focus:border-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              />
                         </div>

                         <button
                              type="submit"
                              disabled={isLoading}
                              className="w-full rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-black py-3 text-sm font-semibold shadow-xs hover:opacity-90 active:scale-[0.99] transition-all mt-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                         >
                              {isLoading ? "Setting up..." : "Complete Setup"}
                         </button>

                         <button
                              type="button"
                              onClick={() => signOut({ callbackUrl: "/auth?mode=signin" })}
                              className="w-full text-sm text-neutral-500 underline underline-offset-4 cursor-pointer"
                         >
                              Sign out
                         </button>
                    </form>
               </div>
          </div>
     );
}

export default function CompanySetupPage() {
     return (
          <Suspense
               fallback={
                    <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)]">
                         <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-800 dark:border-white border-t-transparent" />
                    </div>
               }
          >
               <CompanySetupContent />
          </Suspense>
     );
}