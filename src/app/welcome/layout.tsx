import SubscriptionGuard from "../../components/SubscriptionGuard";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <SubscriptionGuard>{children}</SubscriptionGuard>;
}
