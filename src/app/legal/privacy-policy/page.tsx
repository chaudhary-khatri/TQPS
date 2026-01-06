import LegalLayout from '@/components/LegalLayout';

export default function PrivacyPolicy() {
  return (
    <LegalLayout title="Privacy Policy" lastUpdated="January 6, 2026">
      <p>
        <strong>TheQuestionPapers</strong> is committed to protecting your privacy. This policy outlines how we handle your data.
      </p>

      <h3>1. Data We Collect</h3>
      <ul>
        <li><strong>Account Information:</strong> When you register, we collect basic profile information (such as name and email address) via our secure authentication providers.</li>
        <li><strong>User Content:</strong> Documents, notes, and community posts you upload are stored securely on our cloud infrastructure associated with your account.</li>
        <li><strong>Usage Data:</strong> We analyze aggregated, anonymous usage patterns (such as page views and download counts) to improve platform performance.</li>
      </ul>

      <h3>2. Automated Processing & AI</h3>
      <p>
        We utilize advanced automated systems and artificial intelligence to generate study summaries and quizzes.
      </p>
      <ul>
        <li><strong>Data Usage:</strong> Text content from study materials is processed to generate summaries.</li>
        <li><strong>Privacy:</strong> Your personal private data is not used to train public models. We utilize third-party AI partners who adhere to strict data privacy standards.</li>
      </ul>

      <h3>3. Data Retention</h3>
      <p>
        Your data is retained only as long as your account remains active. You maintain full ownership of your uploaded content and may request account deletion at any time.
      </p>

      <h3>4. Security</h3>
      <p>
        We employ industry-standard encryption and security protocols to protect your data during transmission and storage. While we strive for maximum security, no internet transmission is guaranteed to be 100% secure.
      </p>
    </LegalLayout>
  );
}