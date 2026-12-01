/**
 * Shared TypeScript definitions for Admin Web Portal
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
  createdAt?: string;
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

export type ServiceStatus = 'Submitted' | 'Scheduled' | 'In Progress' | 'Completed' | 'Cancelled';

export interface ServiceRequest {
  id: string;
  userId: string;
  userName: string;
  phone: string;
  productName: string;
  issueType: string;
  preferredDate: string;
  status: ServiceStatus;
  notes?: string;
  createdAt: string | any;
}
