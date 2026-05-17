'use strict';
// This shim wraps Next.js's own compiled React (the canary version it bundles)
// and adds polyfills for useEffectEvent and Activity that Mantine 9 imports
// but the Next.js canary doesn't yet export.
//
// It uses a direct path to avoid webpack's own resolution (which would loop
// back to this file).

// Load the real React from Next.js's compiled version directly
// We use the fact that Next.js's React is the one in its own dist folder.
// The `__dirname` here is our lib/patches folder; we go up to find next.
const nextReact = require('../../node_modules/.pnpm/next@15.5.18_react-dom@19.2.6_react@19.2.6__react@19.2.6/node_modules/next/dist/compiled/react/index.js');

// Re-export everything
module.exports = nextReact;

// Add polyfills for the missing exports that Mantine 9 needs
if (!module.exports.useEffectEvent) {
  module.exports.useEffectEvent = function useEffectEvent(fn) {
    return fn;
  };
}

if (!module.exports.Activity) {
  // On the server, Activity just renders its children
  module.exports.Activity = function Activity({ children }) {
    return children || null;
  };
}
