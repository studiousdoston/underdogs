export enum HttpCode {
  OK = 200,
  CREATED = 201,
  NOT_MODIFIED = 304,
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  FORBIDDEN = 403,
  NOT_FOUND = 404,
  TOO_MANY_REQUESTS = 429,
  INTERNAL_SERVER_ERROR = 500,
}

export enum Message {
  SOMETHING_WENT_WRONG = "Something went wrong!",
  NO_DATA_FOUND = "No data is found",
  CREATE_FAILED = "Create is failed",
  UPDATE_FAILED = "Update is failed",

  USED_NICK_EMAIL = "This username or email is already taken.",
  USED_EMAIL = "You already have an account with this email. Please log in.",
  USED_NICK = "This username is taken. Please choose another one.",
  USED_PHONE = "This phone number is already used.",
  WRONG_CREDENTIALS = "Wrong email or password.",
  MISSING_CREDENTIALS = "Please enter your email and password.",
  WRONG_CURRENT_PASSWORD = "Your current password is wrong.",
  WRONG_PASSWORD = "Your password is wrong.",
  PASSWORD_CHANGED = "Your password was changed. Please log in again.",
  SAME_PASSWORD = "Please choose a password you are not using now.",
  BLOCKED_USER = "Your account is blocked. Please contact us.",
  NOT_AUTHENTICATED = "You are not authenticated, Please login first!",

  WRONG_MEMBER_STATUS = "Please choose ACTIVE or BLOCK.",
  WRONG_MEMBER_ID = "This user id is not valid.",
  CUSTOMER_NOT_FOUND = "This customer was not found.",

  TOO_MANY_MESSAGES = "You can send at most 5 messages per hour. Please try again later.",
  ADMIN_EXISTS = "There is already an admin account. Please log in.",

  PHOTO_MISSING = "Please choose a photo.",
  PHOTO_WRONG_TYPE = "Only JPG, PNG and WebP photos are allowed.",
  PHOTO_UNREADABLE = "This photo can't be read. Please try another one.",
  PHOTO_TOO_LARGE = "The photo can be at most 5 MB.",
  PHOTO_UPLOAD_FAILED = "Upload failed. Send one photo in the field memberImage.",
  REVIEW_UPLOAD_FAILED = "The photos could not be uploaded. A review can have at most 3 photos.",
  PRODUCT_UPLOAD_FAILED = "The photos could not be uploaded. Please try again.",
}

class Errors extends Error {
  public code: HttpCode;
  public message: string;

  static standard = {
    code: HttpCode.INTERNAL_SERVER_ERROR,
    message: Message.SOMETHING_WENT_WRONG,
  };

  constructor(statusCode: HttpCode, statusMessage: string) {
    super();
    this.code = statusCode;
    this.message = statusMessage;
  }
}

export default Errors;
