//* Countries we ship to (ISO 3166-1 alpha-2). The only list: schema, checks and API use it, in this order
export enum Country {
  KR = "KR",
  JP = "JP",
  US = "US",
  GB = "GB",
  DE = "DE",
  AU = "AU",
  UZ = "UZ",
  KZ = "KZ",
  TR = "TR",
  AE = "AE",
}

export const COUNTRY_CODES: Country[] = Object.values(Country);

//* Addresses saved before countries existed have none; they are all in Korea
export const DEFAULT_COUNTRY = Country.KR;
