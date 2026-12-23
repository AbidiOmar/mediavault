// What CI checks in the front end: names that are used but never defined, mistakes that are always bugs, and unused variables (a warning).
// Style rules are left off on purpose: the code uses some compact patterns (assignments in conditions, functions wrapped by reassigning them).
import globals from "globals";

export default [
  {
    files: ["static/*.js"],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "script",
      globals: { ...globals.browser, XLSX: "readonly", clients: "readonly" },
    },
    linterOptions: { reportUnusedDisableDirectives: true },
    rules: {
      "no-undef": "error",
      "no-redeclare": "error",
      "no-dupe-keys": "error",
      "no-dupe-args": "error",
      "no-dupe-else-if": "error",
      "no-const-assign": "error",
      "no-unreachable": "error",
      "no-unsafe-finally": "error",
      "no-self-assign": "error",
      "no-unused-vars": ["warn", { args: "none", caughtErrors: "none" }],
    },
  },
];
