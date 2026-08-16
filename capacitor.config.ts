
import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'site.kelvinsunday.civilhub',
  appName: 'Civil Class Hub',
  webDir: 'dist',
  server: {
    // androidScheme 'https' is critical for Supabase GoTrue and avoiding cleartext blocks
    androidScheme: 'https',
    hostname: 'civil.kelvinsunday.site'
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: false,
      backgroundColor: "#020617",
      androidScaleType: "CENTER_CROP",
      showSpinner: true,
      androidSpinnerStyle: "large",
      spinnerColor: "#10b981"
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#020617'
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"]
    },
    LocalNotifications: {
      iconColor: "#10b981", // Emerald 500
      sound: "beep.wav",
    }
  }
};

export default config;
