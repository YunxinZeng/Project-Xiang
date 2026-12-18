import type { CapacitorConfig } from '@capacitor/cli'
const config: CapacitorConfig = {
  appId: 'local.xiang.game',
  appName: '数字长沙',
  webDir: 'dist',
  backgroundColor: '#091620',
  android: { allowMixedContent: false },
  ios: { contentInset: 'never' },
  server: { androidScheme: 'https' },
}
export default config
