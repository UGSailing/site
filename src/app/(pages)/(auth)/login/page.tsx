import { Metadata } from "next";
import { auth } from "@/lib/auth";
import { SignIn } from "@/components/auth-components";
import { isDevLogin } from "@/lib/dev-login";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
    title: "Sign In",
    description: "Sign in to UGent Sailing",
}

const SignInPage = async ({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) => {
    const session = await auth();

    if (session) redirect("/account")

    const { callbackUrl } = await searchParams;
    const devLoginHref = `/api/login?callbackUrl=${encodeURIComponent(callbackUrl ?? "/account")}`;

    return (
        <div className="mt-5 font-sans items-center justify-items-center min-h-screen px-6">
            <main className="w-full flex flex-col gap-[32px] row-start-1 items-center sm:items-start">
                <section>
                    <div className="text-center flex flex-col gap-4">
                        <SignIn provider="discord" />
                        {isDevLogin() && (
                            <a href={devLoginHref} className="bg-amber-600 text-white p-2 rounded-md">
                                Dev login (no Discord)
                            </a>
                        )}
                    </div>
                </section>
            </main>
        </div>
    )
};

export default SignInPage;
