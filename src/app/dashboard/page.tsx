import DashboardClient from '../../components/DashboardClient';
import OnboardGate from '../../components/OnboardGate';

export default async function Page() {
  return (
    <OnboardGate>
      <DashboardClient />
    </OnboardGate>
  );
}
