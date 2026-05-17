'use strict';
// Use the same vendored jsx-runtime as Next.js SSR layer
let jsxRuntime;
try {
  jsxRuntime = require('next/dist/server/route-modules/app-page/vendored/ssr/react-jsx-runtime');
} catch (_) {
  jsxRuntime = require('next/dist/compiled/react/jsx-runtime');
}
module.exports = jsxRuntime;
