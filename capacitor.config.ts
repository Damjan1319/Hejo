import type { CapacitorConfig } from '@capacitor/cli';

// Isti kod se pakuje u Android i iOS aplikaciju.
// appId promeni jednom pre prve objave (npr. rs.dscode.hejo) – posle se ne menja.
const config: CapacitorConfig = {
  appId: 'rs.dscode.hejo',
  appName: 'Hejo',
  webDir: 'dist'
};

export default config;
