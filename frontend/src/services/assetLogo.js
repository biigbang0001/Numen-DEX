import { BrowserProvider, decodeBase64, encodeBase64, getAddress, keccak256 } from "ethers";
import { logoDomain, logoTypes, LOGO_SIZE } from "../../../config/assetLogo.mjs";
import { CONTRACT_ADDRESSES, NUMEN_NETWORK } from "../config/network";
import { getLogoPermission, saveAssetLogo } from "./api";
import { artworkFrame } from "./logoArtwork";

export async function prepareLogo(file) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a PNG, JPEG or WebP image up to 5 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = LOGO_SIZE;
    const ctx = canvas.getContext("2d");
    const scale = LOGO_SIZE / Math.max(bitmap.width, bitmap.height);
    const w = bitmap.width * scale, h = bitmap.height * scale;
    const draw = () => ctx.drawImage(bitmap, (LOGO_SIZE - w) / 2, (LOGO_SIZE - h) / 2, w, h);
    draw();
    let rgba = ctx.getImageData(0, 0, LOGO_SIZE, LOGO_SIZE).data;
    const frame = artworkFrame(rgba, LOGO_SIZE);
    if (!frame) throw new Error("This image is fully transparent. Choose a visible logo.");
    if (frame.scale !== 1 || frame.x !== 0 || frame.y !== 0) {
      ctx.clearRect(0, 0, LOGO_SIZE, LOGO_SIZE);
      ctx.setTransform(frame.scale, 0, 0, frame.scale, frame.x, frame.y);
      draw();
      rgba = ctx.getImageData(0, 0, LOGO_SIZE, LOGO_SIZE).data;
    }
    return { name: file.name, pixels: encodeBase64(new Uint8Array(rgba.buffer)), preview: canvas.toDataURL("image/png") };
  } finally { bitmap.close(); }
}

export async function publishLogo(address, account, logo, justCreated = false) {
  const asset = getAddress(address);
  const wallet = new BrowserProvider(window.ethereum);
  if ((await wallet.getNetwork()).chainId !== BigInt(NUMEN_NETWORK.chainId)) throw new Error("Switch to Numen Network.");
  const signer = await wallet.getSigner(getAddress(account));
  let state = await getLogoPermission(asset, account);
  for (let i = 0; justCreated && state.permission === "missing" && i < 8; i++) {
    await new Promise(resolve => setTimeout(resolve, 2000));
    state = await getLogoPermission(asset, account);
  }
  if (state.permission === "missing") throw new Error("This contract has not been found in a finalized Numen block.");
  if (state.permission !== "allowed") throw new Error("Connect the asset owner, metadata manager, admin or DEX operator wallet.");
  const deadline = Math.floor(Date.now() / 1000) + 600;
  const imageHash = keccak256(decodeBase64(logo.pixels));
  const signature = await signer.signTypedData(logoDomain(NUMEN_NETWORK.chainId, CONTRACT_ADDRESSES.FACTORY), logoTypes,
    { asset, imageHash, version: state.version, deadline });
  const { version } = await saveAssetLogo(asset, { pixels: logo.pixels, signature, version: state.version, deadline });
  window.dispatchEvent(new CustomEvent("numendex:logo", { detail: { address: asset.toLowerCase(), version } }));
  return version;
}
