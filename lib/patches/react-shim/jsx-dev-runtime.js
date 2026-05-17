'use strict';
// Use the same vendored jsx-dev-runtime as Next.js SSR layer
let jsxDevRuntime;
try {
  jsxDevRuntime = require('next/dist/server/route-modules/app-page/vendored/ssr/react-jsx-dev-runtime');
} catch (_) {
  jsxDevRuntime = require('next/dist/compiled/react/jsx-dev-runtime');
}
module.exports = jsxDevRuntime;
