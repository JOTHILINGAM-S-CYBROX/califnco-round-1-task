/**
 * Califnco Water Purifier Product Dataset Validator
 * Verifies all 55 items, category distribution, pricing logic, and field constraints.
 */
const fs = require('fs');
const path = require('path');

const dataPath = path.join(__dirname, 'data', 'products.json');

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log(' CALIFNCO PRODUCT CATALOG TEST RUNNER');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

try {
  if (!fs.existsSync(dataPath)) {
    console.error('❌ Error: products.json not found at', dataPath);
    process.exit(1);
  }

  const rawData = fs.readFileSync(dataPath, 'utf8');
  const products = JSON.parse(rawData);

  console.log(`📦 Loaded ${products.length} products from products.json\n`);

  if (products.length !== 55) {
    console.error(`❌ Validation Failed: Expected exactly 55 products, found ${products.length}`);
    process.exit(1);
  }

  const categoryCounts = {
    Purifiers: 0,
    Dispensers: 0,
    Pumps: 0,
    Filters: 0,
    Spares: 0
  };

  const expectedCounts = {
    Purifiers: 15,
    Dispensers: 10,
    Pumps: 10,
    Filters: 10,
    Spares: 10
  };

  const idSet = new Set();
  let errors = [];

  products.forEach((p, index) => {
    const itemNum = index + 1;

    // Check unique ID
    if (!p.id || idSet.has(p.id)) {
      errors.push(`Item #${itemNum}: Duplicate or missing ID '${p.id}'`);
    } else {
      idSet.add(p.id);
    }

    // Check name
    if (!p.name || typeof p.name !== 'string' || p.name.trim().length === 0) {
      errors.push(`Item #${itemNum} (${p.id}): Missing product name`);
    }

    // Check category
    if (!categoryCounts.hasOwnProperty(p.category)) {
      errors.push(`Item #${itemNum} (${p.id}): Invalid category '${p.category}'`);
    } else {
      categoryCounts[p.category]++;
    }

    // Check pricing
    if (typeof p.retailPrice !== 'number' || p.retailPrice <= 0) {
      errors.push(`Item #${itemNum} (${p.id}): Invalid retail price ${p.retailPrice}`);
    }
    if (typeof p.wholesalePrice !== 'number' || p.wholesalePrice <= 0) {
      errors.push(`Item #${itemNum} (${p.id}): Invalid wholesale price ${p.wholesalePrice}`);
    }
    if (p.wholesalePrice >= p.retailPrice) {
      errors.push(`Item #${itemNum} (${p.id}): Wholesale price (${p.wholesalePrice}) must be less than retail price (${p.retailPrice})`);
    }

    // Check minimum bulk quantity
    if (typeof p.minBulkQty !== 'number' || p.minBulkQty < 1) {
      errors.push(`Item #${itemNum} (${p.id}): Invalid minBulkQty ${p.minBulkQty}`);
    }

    // Check stock
    if (typeof p.stock !== 'number' || p.stock < 0) {
      errors.push(`Item #${itemNum} (${p.id}): Invalid stock count ${p.stock}`);
    }

    // Check image URL
    if (!p.imageUrl || !p.imageUrl.startsWith('http')) {
      errors.push(`Item #${itemNum} (${p.id}): Invalid image URL '${p.imageUrl}'`);
    }

    // Check description
    if (!p.description || p.description.trim().length < 10) {
      errors.push(`Item #${itemNum} (${p.id}): Missing or insufficient description`);
    }
  });

  console.log('Category Distribution:');
  Object.keys(expectedCounts).forEach((cat) => {
    const actual = categoryCounts[cat];
    const expected = expectedCounts[cat];
    const match = actual === expected ? '✓ PASS' : '❌ FAIL';
    console.log(`  • ${cat.padEnd(12)}: ${actual} / ${expected} ${match}`);
    if (actual !== expected) {
      errors.push(`Category '${cat}' count mismatch: expected ${expected}, got ${actual}`);
    }
  });

  if (errors.length > 0) {
    console.error('\n❌ Found validation errors:');
    errors.forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }

  console.log('\n✅ All 55 products passed data integrity checks!');
  console.log('✓ Validated retail and wholesale pricing discounts');
  console.log('✓ Validated 5 required categories');
  console.log('✓ Validated unique product IDs and specifications\n');
  process.exit(0);

} catch (err) {
  console.error('❌ Exception during validation:', err.message);
  process.exit(1);
}
