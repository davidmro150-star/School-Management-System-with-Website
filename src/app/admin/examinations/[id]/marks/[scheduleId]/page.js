
import MarksEntryClient from "@/components/admin/examinations/MarksEntryClient";

export default async function MarksEntryPage({ params }) {
  const { id, scheduleId } = await params;

  return (
    <MarksEntryClient
      examinationId={id}
      scheduleId={scheduleId}
    />
  );
}
