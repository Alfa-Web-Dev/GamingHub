// ───────────────────────────────────────────────────────────────
//  ADS SETTINGS  (the only file you need to edit to turn ads on)
// ───────────────────────────────────────────────────────────────
// Ads stay OFF until you fill in "publisherId" below.
// 1. Get your site approved by Google AdSense (https://adsense.google.com).
// 2. Paste your publisher ID (looks like "ca-pub-1234567890123456").
// 3. In AdSense, create display ad units and paste each slot number below.
window.GH_ADS = {
  provider: "adsense",          // currently supported: "adsense"
  publisherId: "",              // e.g. "ca-pub-1234567890123456"  (empty = no ads)
  slots: {
    home:   "",                 // banner shown on Home and Category pages
    player: ""                  // banner shown on the game info screen / between plays
  },
  // Show a full-screen-friendly break ad only every N game launches (0 = never).
  // Kept off by default: interruptions hurt retention and AdSense rules are strict.
  interstitialEveryNPlays: 0
};
