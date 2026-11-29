import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { activeChain, qieMainnet, qieTestnet } from "./chain";

export const wagmiConfig = createConfig({
  chains: [activeChain],
  connectors: [injected({ shimDisconnect: true })],
  transports: { [qieMainnet.id]: http(), [qieTestnet.id]: http() } as Record<1990 | 1983, ReturnType<typeof http>>,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
