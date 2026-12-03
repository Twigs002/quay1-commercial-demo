import { getDataset } from "@/lib/data";
import { Providers } from "@/components/providers";
import { AppShell } from "@/components/app-shell";

// Server component: loads the dataset once (fictional seed in DATA_MODE=fictional)
// and hands it to the client providers.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const data = await getDataset();
  return (
    <Providers data={data}>
      <AppShell>{children}</AppShell>
    </Providers>
  );
}
