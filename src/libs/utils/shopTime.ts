//* The days and months of the shop. They start at midnight in Korea, wherever the server runs

export const SHOP_TIME_ZONE = "Asia/Seoul";

//* Korea has no summer time, so the difference to UTC is always 9 hours
const SHOP_OFFSET = 9 * 60 * 60 * 1000;

//* from is included, to is not
export interface Period {
  from: Date;
  to: Date;
}

//!----- startOfDay -----//
//* daysLater: 1 is the next day, -1 the day before
export const startOfDay = (date: Date, daysLater = 0): Date => {
  const shop = new Date(date.getTime() + SHOP_OFFSET);
  return toDate(
    shop.getUTCFullYear(),
    shop.getUTCMonth(),
    shop.getUTCDate() + daysLater,
  );
};

//!----- startOfMonth -----//
export const startOfMonth = (date: Date, monthsLater = 0): Date => {
  const shop = new Date(date.getTime() + SHOP_OFFSET);
  return toDate(shop.getUTCFullYear(), shop.getUTCMonth() + monthsLater, 1);
};

//!----- getDay -----//
//* The whole day of a date; with daysLater -1 the day before
export const getDay = (date: Date, daysLater = 0): Period => ({
  from: startOfDay(date, daysLater),
  to: startOfDay(date, daysLater + 1),
});

//!----- toDate -----//
//* Midnight in Korea. Date.UTC also takes a day or month outside its range, like day 0
const toDate = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month, day) - SHOP_OFFSET);
