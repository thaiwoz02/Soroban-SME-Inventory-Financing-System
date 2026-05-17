export interface User {
  id: string;
  email: string;
  password_hash: string;
  company_name: string;
  stellar_public_key: string | null;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export type UserRole = 'sme' | 'lender' | 'admin';

export interface CreateUserDto {
  email: string;
  password: string;
  company_name: string;
  stellar_public_key?: string;
  role?: UserRole;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface UserPublic {
  id: string;
  email: string;
  company_name: string;
  stellar_public_key: string | null;
  role: UserRole;
  created_at: Date;
}

export function toPublicUser(user: User): UserPublic {
  return {
    id: user.id,
    email: user.email,
    company_name: user.company_name,
    stellar_public_key: user.stellar_public_key,
    role: user.role,
    created_at: user.created_at,
  };
}
