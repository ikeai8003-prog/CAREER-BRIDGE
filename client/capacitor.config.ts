import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.careerbridge.app',
  appName: 'Career Bridge',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
