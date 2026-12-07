import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function singleFileHtmlPlugin(): Plugin {
  return {
    name: 'single-file-html',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const htmlEntry = Object.values(bundle).find(
        (item): item is Extract<typeof item, {type: 'asset'}> =>
          item.type === 'asset' && item.fileName === 'index.html'
      );
      if (!htmlEntry || typeof htmlEntry.source !== 'string') {
        return;
      }

      let html = htmlEntry.source;
      const inlinedFiles: string[] = [];

      // Inline all emitted stylesheets into <style> tags
      for (const [fileName, asset] of Object.entries(bundle)) {
        if (asset.type === 'asset' && fileName.endsWith('.css')) {
          const cssSource =
            typeof asset.source === 'string'
              ? asset.source
              : Buffer.from(asset.source).toString('utf-8');
          const safeCss = cssSource.replace(/<\/style/gi, '<\\/style');
          const linkPattern = new RegExp(
            `<link\\b[^>]*href=["'](?:\\.?\\/)?${escapeRegex(fileName)}["'][^>]*>`,
            'i'
          );
          if (linkPattern.test(html)) {
            html = html.replace(linkPattern, () => `<style>${safeCss}</style>`);
            inlinedFiles.push(fileName);
          }
        }
      }

      // Remove any modulepreload links for chunks we are inlining
      html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>\s*/gi, '');

      // Inline all emitted JS chunks into <script type="module"> tags
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (chunk.type === 'chunk' && fileName.endsWith('.js')) {
          const safeJs = chunk.code.replace(/<\/script/gi, '<\\/script');
          const scriptPattern = new RegExp(
            `<script\\b[^>]*src=["'](?:\\.?\\/)?${escapeRegex(fileName)}["'][^>]*><\\/script>`,
            'i'
          );
          if (scriptPattern.test(html)) {
            html = html.replace(scriptPattern, () => '');
            html = html.replace(
              /<\/body>/i,
              () => `<script type="module">${safeJs}</script>\n  </body>`
            );
            inlinedFiles.push(fileName);
          }
        }
      }

      htmlEntry.source = html;

      // Remove inlined JS/CSS files from output so dist/ contains a single standalone HTML file
      for (const fileName of inlinedFiles) {
        delete bundle[fileName];
      }
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    build: {
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      modulePreload: false,
      chunkSizeWarningLimit: 2000,
    },
    plugins: [
      react(),
      tailwindcss(),
      singleFileHtmlPlugin(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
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
