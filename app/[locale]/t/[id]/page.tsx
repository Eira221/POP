import { PublicTask } from "@/components/merchant/public-task";

export default function PublicTaskPage({ params: { id } }: { params: { id: string } }) {
  return <PublicTask id={id} />;
}
