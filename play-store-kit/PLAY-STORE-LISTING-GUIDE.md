# Google Play Console Submission Guide — MeshMule-Core (`com.caliber49labs.meshmule`)

- **App Name (`≤30` chars):** `MeshMule-Core: 915MHz DTN` (`25` chars)
- **Package ID:** `com.caliber49labs.meshmule`
- **Pricing Policy:** **Free (`$0.00`)** • MIT Open-Source • Zero Ads Ever • Zero Subscriptions
- **Category:** `Tools` (or `Communication`)
- **Signed Bundle (`targetSdkVersion = 36`):** `C:\Users\joelt\antigravity\MeshMule-core\releases\meshmule-core-v1.1.0.aab`
- **Upload Keystore (Keep Private):** `C:\Users\joelt\antigravity\MeshMule-core\releases\meshmule-release-keystore.jks` (Alias: `meshmule_upload`)
- **Privacy Policy URL (`HTTP 200`):** `https://www.49caliber.com/meshmule/privacy.html`
- **Developer Website:** `https://www.49caliber.com`
- **Support Email:** `jthreet@49caliber.com`

## Short Description (`78` / `80` chars)
`Off-grid 915MHz Meshtastic LoRa data mule, barometric squall & canyon SAR tool`

## Full Description
MeshMule-Core is a 100% free, MIT open-source 868/915 MHz LoRa / Meshtastic delay-tolerant telemetry workbench, distributed barometric phased-array solver, and GPS-denied canyon search-and-rescue (SAR) utility developed by 49Caliber Labs.

KEY CAPABILITIES:
• Universal Meshtastic Transceiver Deck: Pair directly over Bluetooth Low Energy (BLE GATT), USB-C Serial (115200 8N1), or local Wi-Fi HTTP with ESP32-S3 and nRF52840 radios (Heltec V3, LILYGO T-Beam Supreme, RAK WisBlock 4631, Seeed SenseCAP T1000-E, Station G2).
• 32-Byte SipHash-2-4 Binary Protocol (0xA1 & 0xB2): Sub-65ms LoRa airtime frames carrying backcountry USGS/NPS/USFS/CDFW/NRCS telemetry and 24-hour river discharge hydrographs with cryptographic authentication and RTC clock-drift calibration.
• Offline Store-and-Forward Citizen-Science Outbox: Persistent on-device IndexedDB queue with one-tap RFC 7946 GeoJSON and scientific CSV export for QGIS, ArcGIS, and hydrological research.
• 2D Distributed Barometric Phased-Array (∇P): Normalizes peer station pressures to sea level (P0) and solves horizontal pressure gradients to track approaching squall bearing and front velocity completely off-grid.
• GPS-Denied Canyon SAR Contour Lock & Trilateration: Combines barometric elevation contour lock (±14 ft) with damped Gauss-Newton 915 MHz LoRa RSSI/SNR ranging when satellite GNSS is canyon-occluded.
• Passive 915 MHz RF Tomography: Evaluates Friis Free-Space Path Loss residuals to estimate boundary-layer refractivity (K-factor, ITU N-units) and Fresnel clearance horizons.

49CALIBER LABS POLICY:
100% Free Open-Source Release (MIT License) • Zero Ads Ever • Zero Subscriptions • Zero Server Tracking.

## Data Safety & App Content Answers
- **Does your app collect or share any of the required user data types?** `No`
- **Contains ads?** `No`
- **Bluetooth Permissions Note (if prompted):** `BLUETOOTH_SCAN` is declared with `android:usesPermissionFlags="neverForLocation"` strictly to pair with user-owned Meshtastic LoRa hardware transceivers when initiated by the user.
