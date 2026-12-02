/**
 * Califnco Water Purifiers - Live Product Reviews Seeder
 * Populates 3 to 10 realistic, category-aware verified-buyer reviews per live product
 * in Firestore `/reviews` (matching ProductDetailScreen.tsx) and updates each product's
 * `rating` and `reviewCount` in `/products`.
 *
 * Usage: node seedProductReviews.js
 */
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  writeBatch,
  query,
  where,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCGttTfA0eptn0jcvR6Pgh9_Kh9P85p41Q",
  authDomain: "web-app-7be70.firebaseapp.com",
  projectId: "web-app-7be70",
  storageBucket: "web-app-7be70.firebasestorage.app",
  messagingSenderId: "651718241499",
  appId: "1:651718241499:web:cce288cd13044e0853f0fe",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Strictly 55 unique Indian customer names
const REVIEWER_NAMES = [
  'Aravind Krishnan',
  'Priya Subramanian',
  'Karthik Rajendran',
  'Divya Narayanan',
  'Suresh Babu',
  'Meenakshi Sundaram',
  'Vigneshwaran S',
  'Anitha Balasubramanian',
  'Ramesh Kannan',
  'Lakshmi Narasimhan',
  'Senthil Kumar',
  'Kavitha Venkataraman',
  'Prakash Murugan',
  'Deepa Chandrasekhar',
  'Harishankar Iyer',
  'Nandhini Parthasarathy',
  'Gokulakrishnan R',
  'Revathi Srinivasan',
  'Manikandan Selvam',
  'Swathi Ramaswamy',
  'Balaji Natarajan',
  'Pavithra Gopalakrishnan',
  'Sathish Kumar M',
  'Keerthana Vijayan',
  'Naveen Kumaravel',
  'Aishwarya Raghavan',
  'Dinesh Babu T',
  'Shalini Jayaraman',
  'Ashok Kumar Pillai',
  'Hemalatha Vasudevan',
  'Vikramaditya Menon',
  'Sneha Kulkarni',
  'Rohit Deshmukh',
  'Pooja Sharma',
  'Siddharth Nair',
  'Ananya Chatterjee',
  'Rajeshwar Rao',
  'Varsha Joshi',
  'Pranav Verma',
  'Neha Malhotra',
  'Abhishek Tiwari',
  'Madhuri Kulkarni',
  'Tarun Khanna',
  'Ishita Banerjee',
  'Gaurav Singhania',
  'Shruti Patwardhan',
  'Nikhil Agarwal',
  'Smita Choudhary',
  'Vivek Deshpande',
  'Radhika Gopalan',
  'Kishore Venkatesh',
  'Bhavana Reddy',
  'Maheshwariappan K',
  'Saravanan Durairaj',
  'Yamini Sankaran',
];

if (new Set(REVIEWER_NAMES).size !== 55 || REVIEWER_NAMES.length !== 55) {
  throw new Error(`Expected 55 unique reviewer names, found ${new Set(REVIEWER_NAMES).size}`);
}

const RATING_POOL = [5, 5, 4, 5, 4.5, 4, 5, 5, 4.5, 5];

const CATEGORY_TEMPLATES = {
  Purifiers: [
    (name) =>
      `Installed the ${name} last month and our tap TDS dropped from 620 ppm to 48 ppm. Water tastes crisp and sweet, and delivery was super fast.`,
    (name) =>
      `Very impressed with the build quality of ${name}. Storage refills quickly, runs quietly, and the mineral balance makes everyday drinking water noticeably better.`,
    (name) =>
      `Upgraded to ${name} for our family of five. TDS control works accurately even with borewell water, and the compact cabinet looks neat on the kitchen wall.`,
    (name) =>
      `Great value for money. ${name} handles high TDS inlet water effortlessly without wasting excessive reject water. Technician setup was smooth.`,
    (name) =>
      `Solid purification performance from ${name}. Zero plastic odor from day one, sturdy tap assembly, and consistent flow rate.`,
    (name) =>
      `Bought ${name} after comparing multiple models. Multi-stage filtration keeps TDS steady around 55 ppm and the UV indicator is clear and reassuring.`,
    (name) =>
      `Using ${name} in our office pantry for over six weeks. Fast recovery rate and reliable auto cut-off when the tank fills up.`,
    (name) =>
      `Clean design and dependable purification. ${name} arrived well-packed and started delivering crystal-clear water right after initial flushing.`,
    (name) =>
      `Excellent water taste and sturdy food-grade tank on the ${name}. Even guests noticed the difference compared to our older unit.`,
    (name) =>
      `Very happy with ${name}. Low maintenance noise, steady TDS output, and prompt delivery from Califnco.`,
  ],
  Dispensers: [
    (name) =>
      `Purchased ${name} for our clinic waiting area. Cooling speed is quick even during peak afternoon heat, and hot water tap locks safely.`,
    (name) =>
      `Heavy-duty stainless steel build on ${name}. Serves cold and normal water cleanly with minimal compressor sound and zero leakage at the faucets.`,
    (name) =>
      `${name} has been running nonstop at our showroom. Rapid chilling capacity, easy-to-clean drip tray, and very neat finish.`,
    (name) =>
      `Great dispenser for commercial spaces. ${name} cools fast, keeps hot water piping hot for tea, and arrived on schedule in protective packaging.`,
    (name) =>
      `Installed ${name} in our office floor. Touch/tap flow is smooth, build quality feels solid, and temperature consistency is spot on.`,
    (name) =>
      `Reliable performance from ${name}. Silent operation compared to our previous dispenser and sturdy legs that don't wobble.`,
    (name) =>
      `Very satisfied with ${name}. Hygienic internal tank, fast cooling recovery, and zero metallic aftertaste.`,
    (name) =>
      `Ideal capacity and clean aesthetics. ${name} handles 30+ people daily without dropping cooling performance.`,
    (name) =>
      `Smooth delivery and hassle-free setup. ${name} delivers chilled water quickly and uses power efficiently.`,
    (name) =>
      `Strong build quality and dependable taps on ${name}. Worth every rupee for busy workplace hydration.`,
  ],
  Pumps: [
    (name) =>
      `Replaced our noisy old pump with ${name}. Nearly silent booster pump pressure and restored membrane output immediately.`,
    (name) =>
      `${name} builds steady pressure without vibrating the purifier cabinet. Pure water flow doubled right after installation.`,
    (name) =>
      `Solid copper-wound motor and clean brass/push-fit ports on ${name}. Runs cool even during long commercial RO cycles.`,
    (name) =>
      `Excellent suction and consistent PSI from ${name}. Works reliably even when overhead tank pressure is low.`,
    (name) =>
      `Ordered ${name} for a 100 GPD upgrade. Fitment was straightforward, zero water weeping at the head, and very quiet operation.`,
    (name) =>
      `Durable booster pump! ${name} has been running smoothly for weeks with strong pressure and fast delivery from Califnco.`,
    (name) =>
      `Very happy with the build quality of ${name}. Low vibration, steady amperage draw, and noticeably faster tank filling.`,
    (name) =>
      `Solved our low-flow RO issue completely. ${name} maintains stable pressure across the membrane without humming.`,
    (name) =>
      `Genuine Califnco quality on ${name}. Heavy base plate, secure mounting grommets, and reliable pressure output.`,
    (name) =>
      `Prompt dispatch and exact specifications. ${name} gave our commercial purifier unit the boost it needed.`,
  ],
  Filters: [
    (name) =>
      `Exact fitment on our purifier housing with ${name}. Easy 10-minute DIY swap and water clarity improved immediately.`,
    (name) =>
      `Genuine ${name} cartridge with tight O-ring seals—no leaks at all. Removed chlorine taste and sediment right away.`,
    (name) =>
      `Ordered a spare set of ${name}. High-density media lasts longer against muddy municipal supply and keeps TDS stable.`,
    (name) =>
      `Very easy filter fitment on ${name}. Noticeably fresher taste and smooth water flow without pressure drop.`,
    (name) =>
      `Authentic sealed packaging for ${name}. Fits standard housings cleanly and restored our purifier's original output.`,
    (name) =>
      `Clean workmanship on ${name}. Zero carbon dust after a short initial flush and crisp drinking water quality.`,
    (name) =>
      `Reliable replacement filter. ${name} brought our RO TDS and taste back to day-one levels at a very fair price.`,
    (name) =>
      `Fast delivery and proper protective wrap on ${name}. Locks snugly into place with zero drips.`,
    (name) =>
      `Using ${name} as part of our annual filter service. Great filtration efficiency and solid outer casing.`,
    (name) =>
      `Consistent quality every time we order ${name}. Keeps our membrane protected from fine silt and rust.`,
  ],
  Spares: [
    (name) =>
      `Used ${name} during a technician service call—exact dimensions, sturdy build quality, and zero leaks under high line pressure.`,
    (name) =>
      `Genuine spare part! ${name} snapped into place cleanly and fixed our purifier shutdown issue immediately.`,
    (name) =>
      `Well-machined fittings and reliable seals on ${name}. Quick delivery saved us from waiting days for a local repair.`,
    (name) =>
      `Ordered ${name} in bulk for our service stock. Consistent finishing, proper voltage/pressure rating, and zero defects.`,
    (name) =>
      `Very pleased with ${name}. Durable material quality compared to generic market spares and fits standard RO assemblies.`,
    (name) =>
      `Easy installation and dependable operation from ${name}. Our unit has been running trouble-free since replacing it.`,
    (name) =>
      `Clean packaging and authentic Califnco part. ${name} performs smoothly under continuous daily load.`,
    (name) =>
      `Great build quality on ${name}. Tight tolerances, no weeping joints, and accurate pressure response.`,
    (name) =>
      `Fast shipping and reliable component. ${name} worked straight out of the box without any adapters needed.`,
    (name) =>
      `Dependable spare for routine maintenance. ${name} keeps our water system running safely and quietly.`,
  ],
};

function hashString(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getReviewCountForProduct(productId, index) {
  const h = hashString(`${productId}-${index}`);
  // Returns a varied integer between 3 and 10 inclusive
  return 3 + (h % 8);
}

function buildStaggeredIsoDate(daysAgo, seedNum) {
  const now = Date.now();
  const hoursOffset = (seedNum % 18) + 2;
  const minutesOffset = (seedNum * 17) % 60;
  const msAgo =
    daysAgo * 24 * 60 * 60 * 1000 +
    hoursOffset * 60 * 60 * 1000 +
    minutesOffset * 60 * 1000;
  return new Date(now - msAgo).toISOString();
}

async function commitOperationsInChunks(operations) {
  const CHUNK_SIZE = 400;
  let committed = 0;

  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const chunk = operations.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((op) => {
      if (op.type === 'set') {
        batch.set(op.ref, op.data);
      } else if (op.type === 'update') {
        batch.update(op.ref, op.data);
      } else if (op.type === 'delete') {
        batch.delete(op.ref);
      }
    });
    await batch.commit();
    committed += chunk.length;
  }

  return committed;
}

async function seedProductReviews() {
  console.log(`Connecting to Firestore project: ${firebaseConfig.projectId}`);

  const productsSnap = await getDocs(collection(db, 'products'));
  if (productsSnap.empty) {
    console.log('No products found in Firestore `/products` collection.');
    process.exit(0);
  }

  const products = productsSnap.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data(),
  }));

  console.log(`Fetched ${products.length} live products from Firestore.`);

  // Fetch any existing reviews so we preserve genuine user reviews and replace only stale seeded ones cleanly
  const existingReviewsSnap = await getDocs(collection(db, 'reviews'));
  const existingByProduct = new Map();
  existingReviewsSnap.forEach((revDoc) => {
    const data = revDoc.data();
    const pid = data?.productId;
    if (!pid) return;
    if (!existingByProduct.has(pid)) {
      existingByProduct.set(pid, []);
    }
    existingByProduct.get(pid).push({ id: revDoc.id, ...data });
  });

  const operations = [];
  let totalSeededReviews = 0;
  let productsUpdated = 0;

  products.forEach((product, prodIdx) => {
    const productId = product.id;
    const productName = product.name || 'Califnco Water System';
    const category = product.category || 'Purifiers';
    const templates = CATEGORY_TEMPLATES[category] || CATEGORY_TEMPLATES.Purifiers;

    const reviewCountTarget = getReviewCountForProduct(productId, prodIdx);
    const baseHash = hashString(productId);
    const reviewerStart = (prodIdx * 7 + (baseHash % 55)) % 55;
    const reviewerStride = 1 + (baseHash % 7); // Coprime-ish small stride; deduplicated below

    const usedNames = new Set();
    const seededForProduct = [];

    for (let rIdx = 0; rIdx < reviewCountTarget; rIdx += 1) {
      // Pick a strictly unique reviewer name for this product
      let candidateIdx = (reviewerStart + rIdx * reviewerStride) % 55;
      while (usedNames.has(REVIEWER_NAMES[candidateIdx])) {
        candidateIdx = (candidateIdx + 1) % 55;
      }
      const userName = REVIEWER_NAMES[candidateIdx];
      usedNames.add(userName);

      const templateFn = templates[(baseHash + rIdx) % templates.length];
      const rating = RATING_POOL[(baseHash + prodIdx + rIdx) % RATING_POOL.length];
      const daysAgo = 1 + (((baseHash >> 2) + rIdx * 6 + prodIdx) % 60);
      const createdAt = buildStaggeredIsoDate(daysAgo, baseHash + rIdx);

      const reviewDocId = `seed_rev_${productId}_${rIdx + 1}`;
      const reviewPayload = {
        productId,
        userId: `verified_buyer_${candidateIdx + 1}`,
        userName,
        rating,
        comment: templateFn(productName),
        verifiedPurchase: true,
        createdAt,
      };

      operations.push({
        type: 'set',
        ref: doc(db, 'reviews', reviewDocId),
        data: reviewPayload,
      });

      seededForProduct.push({ id: reviewDocId, ...reviewPayload });
      totalSeededReviews += 1;
    }

    // Clean up any leftover seeded reviews beyond the new target count, while preserving real user reviews
    const existingList = existingByProduct.get(productId) || [];
    const nonSeededExisting = existingList.filter((r) => !String(r.id).startsWith('seed_rev_'));
    const seededIdsSet = new Set(seededForProduct.map((r) => r.id));
    existingList.forEach((r) => {
      if (String(r.id).startsWith('seed_rev_') && !seededIdsSet.has(r.id)) {
        operations.push({
          type: 'delete',
          ref: doc(db, 'reviews', r.id),
        });
      }
    });

    const combinedReviews = [...seededForProduct, ...nonSeededExisting];
    const totalRatingSum = combinedReviews.reduce(
      (sum, item) => sum + Number(item.rating || 0),
      0
    );
    const avgRating = Number((totalRatingSum / combinedReviews.length).toFixed(1));
    const reviewCount = combinedReviews.length;

    operations.push({
      type: 'update',
      ref: doc(db, 'products', productId),
      data: {
        rating: avgRating,
        reviewCount,
      },
    });
    productsUpdated += 1;

    console.log(
      ` [${prodIdx + 1}/${products.length}] ${productName} (${category}) -> ${seededForProduct.length} seeded reviews | avg ★ ${avgRating} (total ${reviewCount})`
    );
  });

  console.log(`\nCommitting ${operations.length} Firestore writes in safe batch chunks...`);
  const committedCount = await commitOperationsInChunks(operations);

  console.log('\n========================================');
  console.log(`✅ Products updated: ${productsUpdated}`);
  console.log(`✅ Reviews written:  ${totalSeededReviews}`);
  console.log(`✅ Total batch ops:  ${committedCount}`);
  console.log('========================================');
  process.exit(0);
}

seedProductReviews().catch((err) => {
  console.error('\n❌ Failed to seed product reviews:', err?.message || err);
  process.exit(1);
});
