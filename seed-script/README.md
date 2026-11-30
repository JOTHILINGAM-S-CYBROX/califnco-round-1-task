# Califnco 55-Product Firebase Seeder

This tool seeds 55 curated water purification products across 5 categories into Cloud Firestore for Califnco.

## Catalog Distribution (55 Items)
- **Purifiers** (15 products): Domestic RO+UV+UF+TDS systems, Commercial 25/50/100 LPH RO plants, Alkaline mineral purifiers, Under-sink models, IoT smart purifiers.
- **Dispensers** (10 products): Hot/Cold/Normal RO dispensers, Floor-standing 3-tap units, Commercial SS-304 water coolers (40L/80L/150L), Touchless sensor models.
- **Pumps** (10 products): 75/100/150 GPD domestic & commercial booster pumps, 24V/36V/48V diaphragm pumps, self-priming suction pumps, vertical multistage pumps.
- **Filters** (10 products): Spun sediment filters, Granular activated carbon (GAC), Carbon block (CTO), 75/80/100 GPD RO membranes, Alkaline cartridges, UV disinfection lamps, Big Blue whole house filters.
- **Spares** (10 products): 24V/36V SMPS power adapters, Solenoid valves (SV), Low/High pressure switches (LPS/HPS), Auto shut-off valves (ASOV), Membrane housings, Float valves, TDS controller brass valves, 36-piece quick-connect fitting kits.

## Running the Seeder

### 1. Test Dataset Integrity
```bash
node test-seed.js
```
Validates all 55 items, pricing discounts, required attributes, and category distributions.

### 2. Dry-Run Seeder
```bash
node seed.js --dry-run
```
Validates the Firestore batch queue and payload structure without touching live databases.

### 3. Live Cloud Firestore Seeding
1. Download your Firebase service account key:
   - Go to **Firebase Console** > **Project Settings** > **Service accounts**
   - Click **Generate new private key**
2. Save the downloaded JSON file as `seed-script/serviceAccountKey.json`.
3. Run the live seed command:
   ```bash
   npm install
   npm run seed
   ```
