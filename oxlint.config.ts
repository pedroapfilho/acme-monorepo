import { defineConfig } from "oxlint";
import awesomeness from "oxlint-config-awesomeness";
import outtrue from "oxlint-config-awesomeness/outtrue";
import shadcn from "oxlint-config-awesomeness/shadcn";
import systomic from "oxlint-config-awesomeness/systomic";

export default defineConfig({
  extends: [awesomeness, shadcn, outtrue, systomic],
  // Generated runtime is byte-verified and tested in the control plane.
  ignorePatterns: [".github/ci/*.mjs"],
  rules: {
    "shadcn/no-restyle": [
      "error",
      {
        allow: ["layout"],
        contracts: [
          { allow: ["layout", "typography"], deny: ["font-*"], pattern: "^CardTitle$" },
          { allow: ["layout", "spacing"], pattern: "^CardContent$" },
        ],
      },
    ],
  },
  settings: {
    "design-system": { primitives: "@repo/ui/components" },
    shadcn: { ui: "@repo/ui/components" },
    systomic: { packages: ["@repo/*"] },
  },
});
