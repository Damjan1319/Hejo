import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Za GitHub Pages aplikacija živi na /ImeRepozitorijuma/, workflow to podešava preko VITE_BASE.
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  server: { port: 5173, host: true }
});
