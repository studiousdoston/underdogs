export enum MessageTopic {
  ORDER = "ORDER",
  PRODUCT = "PRODUCT",
  ACCOUNT = "ACCOUNT",
  OTHER = "OTHER",
}

//* ANSWERED: a customer with a reply, a guest by email when the admin says so
export enum MessageStatus {
  NEW = "NEW",
  ANSWERED = "ANSWERED",
}
