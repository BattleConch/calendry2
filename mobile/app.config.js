// The backend already lives in the same Repl (see backend/server.py) and is
// reachable from outside the container at the Repl's dev domain, mapped to
// port 8001 via the [[ports]] localPort 8001 -> externalPort 80 rule in
// .replit — so no separate localhost/tunnel wiring is needed for the mobile
// client to reach the shared data API.
const devDomain = process.env.REPLIT_DEV_DOMAIN;
const backendUrl = process.env.EXPO_PUBLIC_BACKEND_URL || (devDomain ? `https://${devDomain}` : "http://localhost:8001");

export default {
  expo: {
    name: "Calendry",
    slug: "calendry-mobile",
    version: "1.0.0",
    orientation: "portrait",
    userInterfaceStyle: "light",
    scheme: "calendry",
    backgroundColor: "#FAF8F5",
    ios: {
      supportsTablet: true,
      bundleIdentifier: "app.calendry.mobile",
      infoPlist: {
        NSCalendarsUsageDescription:
          "Calendry can sync your events with your iPhone's Calendar app when you choose Apple Calendar sync.",
        NSCalendarsFullAccessUsageDescription:
          "Calendry can sync your events with your iPhone's Calendar app when you choose Apple Calendar sync.",
      },
    },
    android: {
      package: "app.calendry.mobile",
      adaptiveIcon: { backgroundColor: "#FAF8F5" },
    },
    web: {},
    plugins: ["expo-secure-store", "expo-web-browser", "expo-font", "expo-splash-screen"],
    extra: {
      backendUrl,
    },
  },
};
