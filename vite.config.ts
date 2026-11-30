import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  const isSingleFile = mode === 'singlefile';

  return {
    base: isSingleFile ? './' : '/',
    plugins: [
      react(),
      tailwindcss(),
      ...(isSingleFile
        ? [
            {
              name: 'stub-pwa-register-singlefile',
              resolveId(id: string) {
                if (id === 'virtual:pwa-register') return '\0virtual:pwa-register';
              },
              load(id: string) {
                if (id === '\0virtual:pwa-register') {
                  return 'export function registerSW() { return () => {}; }';
                }
              },
            },
            viteSingleFile(),
            {
              name: 'singlefile-file-protocol-compat',
              apply: 'build' as const,
              closeBundle() {
                const outFile = path.resolve(import.meta.dirname, 'dist-offline/index.html');
                if (!fs.existsSync(outFile)) return;
                let out = fs.readFileSync(outFile, 'utf-8');

                const iconPath = path.resolve(import.meta.dirname, 'public/icon.svg');
                if (fs.existsSync(iconPath)) {
                  const svg = fs
                    .readFileSync(iconPath, 'utf-8')
                    .replace(/\s+/g, ' ')
                    .trim();
                  const dataUri = `data:image/svg+xml,${encodeURIComponent(svg)}`;
                  out = out.replace(
                    /<link\s+rel="icon"[^>]*href="\.\/icon\.svg"[^>]*>/i,
                    `<link rel="icon" type="image/svg+xml" href="${dataUri}" />`
                  );
                }
                out = out.replace(
                  /<link\s+rel="apple-touch-icon"[^>]*href="\.\/apple-touch-icon\.png"[^>]*>\s*/i,
                  ''
                );

                // Extract Vite's inlined module script and convert to classic <script> right before </body>
                // so file:// protocol in Safari / Huawei Browser / Android WebView executes without CORS module block.
                const moduleScriptRegex =
                  /<script\b([^>]*)type="module"([^>]*)>([\s\S]*?)<\/script>/gi;
                const extractedScripts: string[] = [];
                out = out.replace(
                  moduleScriptRegex,
                  (_match, beforeAttrs: string, afterAttrs: string, code: string) => {
                    const combinedAttrs = `${beforeAttrs} ${afterAttrs}`;
                    if (/\bsrc=/.test(combinedAttrs)) {
                      return _match;
                    }
                    extractedScripts.push(code);
                    return '';
                  }
                );

                if (extractedScripts.length > 0) {
                  const classicTags = extractedScripts
                    .map((code) => `<script>${code}</script>`)
                    .join('\n');
                  const bodyCloseIdx = out.lastIndexOf('</body>');
                  if (bodyCloseIdx !== -1) {
                    out =
                      out.slice(0, bodyCloseIdx) +
                      classicTags +
                      '\n  ' +
                      out.slice(bodyCloseIdx);
                  }
                }
                fs.writeFileSync(outFile, out, 'utf-8');
              },
            },
          ]
        : [
            VitePWA({
              registerType: 'autoUpdate',
              includeAssets: [
                'icon.svg',
                'apple-touch-icon.png',
                'pwa-192x192.png',
                'pwa-512x512.png',
                'pwa-maskable-512x512.png',
              ],
              manifest: {
                id: '/',
                name: '学脉通 · K12双教材知识图谱与错题自适应系统',
                short_name: '学脉通',
                description:
                  '学脉通——中国小学到高中全学科知识脉络（上教版/人教版双教材），提供智能错因溯源、跨学科关联图谱、错题智能重练组卷与个性化学习进度报告。',
                theme_color: '#0F766E',
                background_color: '#F7F8FA',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                icons: [
                  {
                    src: '/pwa-192x192.png',
                    sizes: '192x192',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: '/pwa-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: '/pwa-maskable-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                ],
              },
              workbox: {
                // 发版后新 Service Worker 立即接管，避免平板/浏览器一直看到旧版本
                skipWaiting: true,
                clientsClaim: true,
                cleanupOutdatedCaches: true,
                maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
                globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
                globIgnores: ['download/**', 'offline/**'],
                navigateFallbackDenylist: [/^\/offline/, /^\/download\//],
              },
              devOptions: {
                enabled: true,
                type: 'module',
              },
            }),
          ]),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error || isSingleFile) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    build: isSingleFile
      ? {
          outDir: 'dist-offline',
          emptyOutDir: true,
          assetsInlineLimit: 100_000_000,
          cssCodeSplit: false,
          rolldownOptions: {
            output: {
              format: 'iife',
              inlineDynamicImports: true,
            },
          },
        }
      : undefined,
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
