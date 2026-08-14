import path from "path";
import multer from "multer";
import fs from "fs";
import { v4 } from "uuid";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

//? ➡️➡️ MULTER IMAGE UPLOADER ⬅️⬅️
function getTargetImageStorage(address: any) {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      const dest = path.join(__dirname, "..", "..", "uploads", address);
      console.log("DESTINATION:", dest);
      fs.mkdirSync(dest, { recursive: true });
      cb(null, dest);
    },
    filename: (req, file, cb) => {
      const extension = path.parse(file.originalname).ext;
      const random_name = v4() + extension;
      cb(null, random_name);
    },
  });
}
const makeUploader = (address: string) => {
  const storage = getTargetImageStorage(address);
  return multer({ storage: storage });
};
export default makeUploader;
