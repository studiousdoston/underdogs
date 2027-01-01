//!----- orNull -----//
//* null if one part of a page can't be loaded: the page says so there and still shows the others
export const orNull = async <R>(part: Promise<R>): Promise<R | null> => {
  try {
    return await part;
  } catch (err) {
    console.log("ERROR: a part of the page", err);
    return null;
  }
};
