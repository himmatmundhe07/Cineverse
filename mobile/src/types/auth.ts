export interface User {
  _id: string;
  fullName: string;
  username: string;
  email: string;
  age?: number;
  picture?: string;
  bio?: string;
  favoriteGenres?: string[];
  watchlistCount?: number;
  reviewsCount?: number;
  isVerified?: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
  message?: string;
}

export interface RegisterResponse {
  message: string;
  userId: string;
  email: string;
}
