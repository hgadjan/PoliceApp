// Shim for the Next.js server bundle: re-export everything from Next.js's
// compiled React, and add useEffectEvent / Activity polyfills that Mantine 9
// imports but Next.js's bundled React canary does not yet export.
'use strict';

const React = require('react');

// Polyfill useEffectEvent: essentially useCallback without dep-array checking.
// On the server, it's a no-op; events are never called during SSR.
if (!React.useEffectEvent) {
  React.useEffectEvent = function useEffectEvent(fn) {
    return fn;
  };
}

// Polyfill Activity: on the server it renders its children directly.
if (!React.Activity) {
  React.Activity = function Activity({ children }) {
    return children;
  };
}

module.exports = React;
