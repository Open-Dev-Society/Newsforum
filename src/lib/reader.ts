import { currentMember } from "./member";

export async function getReaderIdFromCookies() {
  const user = await currentMember();
  return user ? "member:" + user.id : undefined;
}
