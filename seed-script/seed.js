/**
 * Califnco Water Purifiers - Firestore Database Seeder
 * Uploads 55 realistic water purifier products to Firebase Project: web-app-7be70
 * Uses Firebase Client SDK (firebase/app & firebase/firestore) in test mode without service accounts.
 */
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, writeBatch } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfig = {
  apiKey: "AIzaSyCGttTfA0eptn0jcvR6Pgh9_Kh9P85p41Q",
  authDomain: "web-app-7be70.firebaseapp.com",
  projectId: "web-app-7be70",
  storageBucket: "web-app-7be70.firebasestorage.app",
  messagingSenderId: "651718241499",
  appId: "1:651718241499:web:cce288cd13044e0853f0fe"
};

console.log('Connecting to Firebase Project:', firebaseConfig.projectId);
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Load 55 realistic products from data/products.json
const rawData = fs.readFileSync(path.join(__dirname, 'data', 'products.json'), 'utf-8');
const products = JSON.parse(rawData);

async function seed() {
  console.log(`Preparing to seed ${products.length} water purifier items across 5 categories...`);
  
  const batch = writeBatch(db);

  products.forEach((product, idx) => {
    const docId = product.id || `prod_${idx + 1}`;
    const docRef = doc(db, 'products', docId);

    const payload = {
      name: product.name,
      category: product.category,
      retailPrice: Number(product.retailPrice),
      wholesalePrice: Number(product.wholesalePrice),
      minBulkQty: Number(product.minBulkQty),
      imageUrl: product.imageUrl,
      stock: Number(product.stock),
      description: product.description || '',
      rating: product.rating || 4.8,
      specifications: product.specifications || {},
      createdAt: new Date().toISOString()
    };

    batch.set(docRef, payload);
    console.log(` [${idx + 1}/${products.length}] Queued: [${product.category}] ${product.name}`);
  });

  console.log('\nCommitting batch to Firestore...');
  await batch.commit();
  console.log(`\n🎉 SUCCESS: All ${products.length} products successfully uploaded to Firestore /products collection in project ${firebaseConfig.projectId}!`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('\n❌ Error seeding Firestore products:', err.message || err);
  process.exit(1);
});
