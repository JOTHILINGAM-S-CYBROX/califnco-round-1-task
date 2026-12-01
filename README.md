# Califnco Water Purifier E-Commerce & AI Automation

Full-stack customer & wholesale dealer mobile application, web admin operations portal, catalog seed script, and automation workflows for Califnco Water Purifiers.

## Architecture

- `/mobile-app`: React Native (Expo) Android application for retail customers and approved wholesale dealers.
- `/admin-web`: Next.js App Router admin portal for order management, dealer verification, catalog operations, and service desk dispatch.
- `/seed-script`: Node.js catalog seeder populating 55+ water purifier products, dispensers, booster pumps, filters, and spares.

## Payment Gateway Note

Payment Gateway Alternative: Used Stripe Sandbox Test Mode (`pk_test_...`) instead of Razorpay Test Mode because Razorpay India's 2026 onboarding enforces Video KYC before issuing test keys.
