import path from "path"
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react-swc"
import tailwindcss from "@tailwindcss/vite"

/** Puts the stylesheet inside the page. The splash can then paint from the first response. */
const inlineStyles: Plugin = {
    name: "inline-styles",
    enforce: "post",
    generateBundle(_, bundle) {
        const page = bundle["index.html"]
        if (page?.type !== "asset") return
        let html = String(page.source)
        for (const [name, file] of Object.entries(bundle)) {
            if (file.type !== "asset" || !name.endsWith(".css")) continue
            const link = new RegExp(`<link rel="stylesheet"[^>]*${name}[^>]*>`)
            if (!link.test(html)) continue
            html = html.replace(link, () => `<style>${file.source}</style>`)
            delete bundle[name]
        }
        page.source = html
    },
}

export default defineConfig({
    plugins: [react(), tailwindcss(), inlineStyles],
    optimizeDeps: { include: ["@ui-sdk/react/button", "@ui-sdk/react/tooltip", "three"] },
    resolve: {
        dedupe: ["react", "react-dom"],
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },
})
