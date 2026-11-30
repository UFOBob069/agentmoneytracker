import SubscriptionGuard from "../../components/SubscriptionGuard";
export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <SubscriptionGuard accountOnly>{children}</SubscriptionGuard>;
}
