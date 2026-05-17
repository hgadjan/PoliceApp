import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  // Tauri expects a static export
  trailingSlash: true,
  // Mantine 9 ESM uses Activity/useEffectEvent from React 19.2+ stable.
  // Next.js 15 bundles its own React canary (19.2.0-canary) that predates
  // those exports. Fix strategy:
  // - Client bundle: alias react/react-dom to the project's React 19.2.6
  //   which exports both Activity and useEffectEvent.
  // - Server bundle: use NormalModuleReplacementPlugin to redirect 'react'
  //   imports in @mantine/* files to a shim that proxies Next.js's canary
  //   React but adds the missing polyfills — keeping one React instance.
  webpack(config, { isServer, webpack: bundler }) {
    if (!isServer) {
      // Client: full project React 19.2.6 with Activity + useEffectEvent
      config.resolve.alias = {
        ...config.resolve.alias,
        react: path.resolve("./node_modules/react"),
        "react-dom": path.resolve("./node_modules/react-dom"),
      };
    } else {
      // Server: redirect @mantine's 'react' imports to our polyfill shim
      // The shim proxies Next.js's compiled React and adds missing exports.
      const shimPath = path.resolve("./lib/patches/react-shim/index.js");
      config.plugins = [
        ...(config.plugins || []),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        new (bundler as any).NormalModuleReplacementPlugin(
          /^react$/,
          (resource: { context: string; request: string }) => {
            if (resource.context?.includes("@mantine")) {
              resource.request = shimPath;
            }
          }
        ),
      ];
    }
    return config;
  },
};

export default nextConfig;
