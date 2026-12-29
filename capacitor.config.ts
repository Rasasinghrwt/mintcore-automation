import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mintcore.automation',
  appName: 'MINTCORE AUTOMATION',
  webDir: 'dist',
  android: {
    backgroundColor: '#0B1120',
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
