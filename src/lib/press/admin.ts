import { currentMember } from "@/lib/member";
import { adminIds } from "./store";
export async function currentAdmin() {
  const member = await currentMember();
  return member && adminIds().includes(member.id) ? member : null;
}
