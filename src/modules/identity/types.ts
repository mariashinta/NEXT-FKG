export type Administrator = {
  id: string;
  fullName: string;
  role: "admin";
};

export type SignInCredentials = {
  email: string;
  password: string;
};

export type IdentityRepository = {
  findAdministrator(email: string): Administrator | null;
  clearSession(): null;
};
