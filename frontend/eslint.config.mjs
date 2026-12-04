import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: [".next/**", "out/**", "build/**", "next-env.d.ts"],
  },
  {
    rules: {
      // Decisión documentada en DECISIONS.md:
      // - set-state-in-effect: choca con el patrón fetch-on-mount + estado loading
      //   (setState dentro de callbacks de promesas lanzadas en el efecto).
      // - purity: bloquea Date.now() en render; se usa para dividir
      //   próximas/históricas tras la hidratación (inicial 0 en servidor).
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/purity": "off",
    },
  },
];

export default eslintConfig;
