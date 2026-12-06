import { defineConfig } from 'vite';

// Two pages: the site, and the card at /card/.
export default defineConfig({
  build: {
    rollupOptions: {
      input: { main: 'index.html', card: 'card/index.html' },
    },
  },
});
