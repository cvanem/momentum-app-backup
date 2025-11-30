import OnboardGate from '../../../components/OnboardGate';
import CheckinClient from '../../../components/CheckinClient';
import { makeReturnTo } from '../../../lib/returnTo';

export default async function Page({ params, searchParams }: { params: { id: string } | Promise<{ id: string }>, searchParams?: any }) {
  const { id } = await params;
  const returnTo = await makeReturnTo(params, searchParams, () => `/checkin/${id}`);

  return (
    <OnboardGate returnTo={returnTo}>
      <CheckinClient id={id} />
    </OnboardGate>
  );
}
