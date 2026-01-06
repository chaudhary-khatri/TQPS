// src/app/test-result/[testId]/page.tsx

import ResultFeedback from "@/components/mockTest/ResultFeedback";

interface PageProps {
  params: Promise<{ testId: string }>;
}

export default async function TestResultPage({ params }: PageProps) {
  // In Next.js 15, params must be awaited
  const resolvedParams = await params;
  
  return <ResultFeedback testId={resolvedParams.testId} />;
}