import { VaultGuard } from "@/components/shell/vault-guard";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <VaultGuard>{children}</VaultGuard>;
}
