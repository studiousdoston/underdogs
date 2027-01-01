//!----- firstPhotoExpr -----//
//* For aggregate(): the first photo of the first color. Missing if there is none
export const firstPhotoExpr = (prefix: string) => ({
  $arrayElemAt: [
    { $ifNull: [{ $arrayElemAt: [`$${prefix}Colors.images`, 0] }, []] },
    0,
  ],
});
