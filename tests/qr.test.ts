import {test} from "node:test";
import assert from "node:assert/strict";
import QRCode from "qrcode";
import {generateTotpSecret,otpauthUrl} from "../packages/auth/totp.ts";

test("2FA: QR-Code enthält den otpauth-Link als PNG",async()=>{
  const url=otpauthUrl(generateTotpSecret());
  assert.match(url,/^otpauth:\/\/totp\//);
  const data=await QRCode.toDataURL(url,{width:220,margin:1,errorCorrectionLevel:"M"});
  assert.match(data,/^data:image\/png;base64,/);
  const png=Buffer.from(data.split(",")[1],"base64");
  assert.deepEqual([...png.subarray(0,8)],[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
  assert.ok(png.length>500);
});