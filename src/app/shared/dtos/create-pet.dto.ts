export type CreatePetDto = {
  type: string;
  name: string;
  /** Calendar date, `YYYY-MM-DD`. */
  birthDate: string;
  location: string;
  gender: string;
  breed: string;
  description: string;
};
