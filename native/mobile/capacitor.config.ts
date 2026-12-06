import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'jp.fukuoka.officeorgchart',
  appName: 'Office Org Chart',
  webDir: '../../dist',
  android: {
    backgroundColor: '#f8fafc',
  },
  ios: {
    contentInset: 'never',
  },
};

export default config;
