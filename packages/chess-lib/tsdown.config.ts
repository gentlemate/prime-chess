import { defineConfig } from "tsdown";

export default defineConfig({
    entry: { index: "src/index.ts", openings: "src/openings/index.ts" },
    format: "es",
    dts: true,
    sourcemap: true,
    fixedExtension: false,
});
