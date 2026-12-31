const PHONE_SEPARATORS = /[\s\-.()[\]]/g;
const KOREAN_PREFIX = /^\+820?/; //* the 0 is for "+82 (0)10..."

//!----- normalizePhone -----//
//* "010-1234 5678" and "+82 10-1234-5678" -> "01012345678", so one number can't be used twice.
//* "+998 (90) 123.45.67" -> "+998901234567"
export const normalizePhone = (text: string): string =>
  text.replace(PHONE_SEPARATORS, "").replace(KOREAN_PREFIX, "0");
