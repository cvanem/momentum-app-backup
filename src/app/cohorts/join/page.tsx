import OnboardGate from '../../../components/OnboardGate';
import JoinCohortClient from '../../../components/JoinCohortClient';
import { makeReturnTo } from '../../../lib/returnTo';

export default async function Page({ searchParams }: { searchParams?: any }) {
  const returnTo = await makeReturnTo(undefined, searchParams, () => '/cohorts/join');

  return (
    <OnboardGate returnTo={returnTo}>
      <JoinCohortClient />
    </OnboardGate>
  );
}
