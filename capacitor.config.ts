import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.ctrlfin.app",
  appName: "CtrlFin",
  webDir: "public",
  server: {
    url: process.env.CAPACITOR_SERVER_URL || "https://ctrlfin.vercel.app",
    cleartext: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#3B82F6",
    },
  },
};

export default config;
