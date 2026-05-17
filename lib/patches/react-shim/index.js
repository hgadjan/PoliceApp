'use strict';
// Server-side React shim for Mantine 9 + Next.js 15 compatibility.
//
// Next.js App Router SSR uses a vendored React from:
//   next/dist/server/route-modules/app-page/vendored/ssr/react.js
// Our shim must load that EXACT module so hooks share the same dispatcher.
//
// Mantine 9 additionally needs useEffectEvent and Activity which this
// canary doesn't export — we add polyfills for them.

let React;
try {
  // Try to load the SSR-layer vendored React (same instance as hooks context)
  React = require('next/dist/server/route-modules/app-page/vendored/ssr/react');
} catch (_) {
  // Fallback to compiled React if SSR vendored isn't available
  React = require('next/dist/compiled/react');
}

module.exports = React;

// Add polyfills for exports that Mantine 9 needs but this canary lacks
if (!module.exports.useEffectEvent) {
  // useEffectEvent: stabilizes a callback without adding it to effect deps.
  // On the server, the callback is never called — just needs to not throw.
  module.exports.useEffectEvent = function useEffectEvent(fn) { return fn; };
}
if (!module.exports.Activity) {
  // Activity: React 19 API for view transitions. Renders children on server.
  module.exports.Activity = function Activity({ children }) { return children || null; };
}
