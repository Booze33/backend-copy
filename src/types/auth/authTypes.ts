import { Role } from '@prisma/client';

export interface UserData {
  role?: Role;
  name: string;
  email: string;
  schoolId?: string;
  password: string;
}

export interface CreateUserData {
  role: Role;
  name: string;
  email: string;
  schoolId: string;
  password: string;
}

export interface SignInUserData {
  email: string;
  password: string;
}

export interface PasswordData {
  email: string;
  password: string;
}

export interface DecodedToken {
  userId: string;
  iat: number;
  exp: number;
}