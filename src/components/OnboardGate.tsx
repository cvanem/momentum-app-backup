import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { findUserById } from '../lib/db-api';

export default async function OnboardGate({ children, returnTo }: { children: React.ReactNode; returnTo?: string }) {
  const authRes = await auth();
  const userId = (authRes as any)?.userId;
  if (!userId) {
    const dest = returnTo ? `/sign-in/prepare?redirectTo=${encodeURIComponent(returnTo)}` : '/sign-in';
    redirect(dest);
  }

  // Ensure we have a DB row for this user; if not, send them to onboarding (root)
  try {
    const existing = await findUserById(userId as string);
    if (!existing) {
      // Redirecting to `/` which will render the onboarding client when a DB row is missing
      // Preserve the original requested path so onboarding can return the user there after completion.
      if (returnTo) {
        redirect(`/?redirectTo=${encodeURIComponent(returnTo)}`);
      }
      redirect('/');
    }
  } catch (err) {
    // If the DB check errors, fail closed and redirect to onboarding.
    redirect('/');
  }

  return <>{children}</>;
}
