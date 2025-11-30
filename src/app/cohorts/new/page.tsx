import OnboardGate from '../../../components/OnboardGate';
import CreateCohortClient from '../../../components/CreateCohortClient';
import { makeReturnTo } from '../../../lib/returnTo';

export default async function Page({ searchParams }: { searchParams?: any }) {
  const returnTo = await makeReturnTo(undefined, searchParams, () => '/cohorts/new');

  return (
    <OnboardGate returnTo={returnTo}>
      <CreateCohortClient />
    </OnboardGate>
  );
}