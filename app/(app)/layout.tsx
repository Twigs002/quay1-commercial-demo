import { getDataset } from "@/lib/data";
import { Providers } from "@/components/providers";
import { StoreProvider } from "@/components/store";
import { AppShell } from "@/components/app-shell";

// Server component: loads the dataset once (fictional seed in DATA_MODE=fictional)
// and hands it to the client providers. StoreProvider holds in-session edits.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const data = await getDataset();
  return (
    <Providers data={data}>
      <StoreProvider data={data}>
        <AppShell>{children}</AppShell>
      </StoreProvider>
    </Providers>
  );
}
