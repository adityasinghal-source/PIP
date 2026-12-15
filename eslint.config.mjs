import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    // React Three Fiber animates by mutating Three.js objects (materials,
    // transforms) inside useFrame, outside React's render cycle. That is the
    // library's intended pattern, so the compiler's immutability rule does not
    // apply to 3D scene components.
    files: ["src/components/game/**/*.tsx"],
    rules: { "react-hooks/immutability": "off" },
  },
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
];

export default config;
