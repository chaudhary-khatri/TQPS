import LegalLayout from '@/components/LegalLayout';

export default function CookiePolicy() {
  return (
    <LegalLayout title="Cookie Policy" lastUpdated="January 6, 2026">
      <p>
        We use cookies and local storage technologies to ensure <strong>TheQuestionPapers</strong> functions correctly and securely.
      </p>

      <h3>1. Essential Technologies</h3>
      <p>
        We use necessary cookies and storage mechanisms to maintain your secure session, keep you logged in while you navigate, and prevent security risks such as Cross-Site Request Forgery (CSRF).
      </p>

      <h3>2. Site Functionality</h3>
      <p>
        We use local browser storage to improve your experience. This includes:
      </p>
      <ul>
        <li><strong>Performance:</strong> Caching temporary data to speed up page loads and reduce server requests.</li>
        <li><strong>User State:</strong> Remembering your progress in quizzes and tracking session-based interactions to ensure accurate analytics.</li>
        <li><strong>Preferences:</strong> Saving your UI settings (such as reading modes or audio preferences).</li>
      </ul>

      <h3>3. Third-Party Analytics</h3>
      <p>
        We may use trusted third-party services to analyze aggregated traffic trends. These providers are restricted from using your data for any purpose other than providing services to us.
      </p>
    </LegalLayout>
  );
}