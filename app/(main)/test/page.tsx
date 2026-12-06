import { redirect } from "next/navigation";

export default function PastTestsPage() {
  redirect("/test/dashboard#student-results-heading");
}
