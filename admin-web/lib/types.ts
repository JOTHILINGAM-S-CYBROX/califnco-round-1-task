/**
 * Shared TypeScript definitions for Califnco Admin Web Portal
 */

export type UserRole = 'customer' | 'dealer' | 'admin';

export interface User {
  uid: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isApproved: boolean;
  referralCode?: string;
  fcmToken?: string;
  createdAt?: any;
}

export type ProductCategory = 'Purifiers' | 'Dispensers' | 'Pumps' | 'Filters' | 'Spares';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  retailPrice: number;
  wholesalePrice: number;
  minBulkQty: number;
  imageUrl: string;
  images?: string[];
  stock: number;
  description: string;
  specifications?: Record<string, string>;
  rating?: number;
  reviewCount?: number;
  updatedAt?: string;
}

export type OrderStatus = 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';

export interface DeliveryAddress {
  text: string;
  lat: number;
  lng: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
}

export interface Order {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  items: OrderItem[];
  totalAmount: number;
  paymentId: string;
  deliveryAddress: DeliveryAddress;
  status: OrderStatus;
  createdAt: string | any;
}

export type ServiceStatus =
  | 'Open'
  | 'Submitted'
  | 'Scheduled'
  | 'In Progress'
  | 'Completed'
  | 'Resolved'
  | 'Cancelled';

export interface ServiceRequest {
  id: string;
  userId: string;
  userName: string;
  phone: string;
  address?: string;
  orderId?: string;
  productId?: string;
  productName: string;
  issueType: string;
  preferredDate: string;
  status: ServiceStatus;
  notes?: string;
  createdAt: string | any;
  _collection?: 'serviceRequests' | 'service_requests';
}

export interface ProductReview {
  id: string;
  productId: string;
  orderId?: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  verifiedPurchase?: boolean;
  createdAt: string | any;
}

export interface OperationalSettings {
  monthlyRevenueTarget: number;
  lowStockThreshold: number;
  autoOrderEmailReceipts: boolean;
  autoOrderSmsUpdates: boolean;
  autoServiceSmsAlerts: boolean;
  supportPhone: string;
  supportEmail: string;
  updatedAt?: any;
}
