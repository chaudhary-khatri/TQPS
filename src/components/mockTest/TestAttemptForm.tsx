'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { FiClock, FiCheckCircle, FiAlertCircle, FiSend, FiBook, FiSave, FiChevronUp, FiMenu, FiX } from 'react-icons/fi';
// FIX 1: Import auth to get the current userId
import { auth } from '@/lib/firebaseConfig';

interface Question {
  id: string;
  type?: 'mcq' | 'written';
  question: string;
  options?: string[];
  marks?: number;
  section?: string;
}

interface Props {
  testId: string;
  title: string;
  duration: number; // in minutes
  questions: Question[];
}

export default function TestAttemptForm({ testId, title, duration, questions }: Props) {
  const router = useRouter();
  const [answers, setAnswers] = useState<{ [id: string]: string }>({});
  const answersRef = useRef(answers);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(duration * 60);
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [currentSection, setCurrentSection] = useState('all');

  const totalQuestions = questions.length;
  const answeredQuestions = Object.keys(answers).filter(id => answers[id]?.trim()).length;
  const progress = totalQuestions === 0 ? 0 : (answeredQuestions / totalQuestions) * 100;
  const isTimeCritical = timeLeft < 300; 

  const sections = ['all', ...Array.from(new Set(questions.map(q => q.section || 'General')))];

  const filteredQuestions = currentSection === 'all'
    ? questions
    : questions.filter(q => (q.section || 'General') === currentSection);

  useEffect(() => { answersRef.current = answers; }, [answers]);

  useEffect(() => {
    const saved = localStorage.getItem(`test-${testId}-answers`);
    if (saved) setAnswers(JSON.parse(saved));
  }, [testId]);

  useEffect(() => {
    const interval = setInterval(() => {
      localStorage.setItem(`test-${testId}-answers`, JSON.stringify(answersRef.current));
      setSaveStatus('saving');
      setTimeout(() => setSaveStatus('saved'), 1000);
    }, 30000);
    return () => clearInterval(interval);
  }, [testId]);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          setAutoSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
        }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!feedback) {
        e.preventDefault();
        e.returnValue = 'Are you sure you want to leave? Your test progress will be lost.';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [feedback]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleChange = (questionId: string, value: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: value }));
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = useCallback(async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting || feedback) return;

    // FIX 2: Get the userId from Firebase Auth
    const userId = auth.currentUser?.uid;
    if (!userId) {
        setError("User not authenticated. Please log in.");
        return;
    }

    setSubmitting(true);
    setError(null);

    const unanswered = questions.filter(q => !answersRef.current[q.id]?.trim());
    if (unanswered.length > 0 && !autoSubmitted) {
      // Optional: Logic for unanswered warning
    }

    try {
      const response = await fetch('/api/mock-test/evaluate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          testId,
          title, 
          userId, // FIX 3: Include userId in the payload
          submittedAt: new Date().toISOString(), 
          answers: answersRef.current,
          questions
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        // FIX 4: Check for 'error' field (backend standard) or 'message'
        throw new Error(errorData.error || errorData.message || 'Failed to submit test');
      }

      const results = await response.json();

      localStorage.setItem(`test-${testId}-results`, JSON.stringify(results));
      localStorage.removeItem(`test-${testId}-answers`);

      setFeedback({ success: true });
    } catch (err: any) {
      setError(err.message || 'Failed to submit test. Please try again.');
      console.error('Submission error:', err);
    } finally {
      setSubmitting(false);
    }
  }, [submitting, feedback, testId, questions, autoSubmitted, title]);

  if (feedback) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <FiCheckCircle className="w-12 h-12 text-green-500" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-4">Test Submitted Successfully!</h1>
          <p className="text-gray-600 mb-8">
            Your answers have been submitted successfully. You can view your results now.
          </p>
          <div className="bg-indigo-50 rounded-xl p-6 mb-8">
            <div className="flex justify-between mb-4">
              <span className="text-gray-600">Questions Answered</span>
              <span className="font-medium">{answeredQuestions}/{totalQuestions}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="h-3 rounded-full bg-gradient-to-r from-indigo-500 to-blue-500"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>
          <button
            onClick={() => router.push(`/test-result/${testId}`)}
            className="bg-gradient-to-r from-indigo-600 to-blue-500 text-white px-6 py-3 rounded-lg font-medium hover:opacity-90 transition-opacity w-full max-w-xs"
          >
            View Results
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-500">
      {/* Mobile sidebar toggle button */}
      <button
        className="fixed top-4 left-4 z-30 p-2 rounded-full bg-indigo-600 text-white shadow-lg md:hidden"
        onClick={() => setMobileSidebarOpen(true)}
      >
        <FiMenu className="w-6 h-6" />
      </button>

      {/* Sidebar for medium and large screens */}
      <div className="hidden md:block fixed top-0 left-0 h-full w-64 bg-gradient-to-b from-indigo-800 to-indigo-900 text-white shadow-xl z-20">
        <div className="p-6 border-b border-indigo-700">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <FiBook className="w-5 h-5" />
            {title}
          </h2>
          <p className="text-indigo-200 text-sm mt-1">Test Navigation</p>
        </div>

        <div className="p-4">
          <h3 className="font-medium text-indigo-300 mb-2">Sections</h3>
          <div className="space-y-1">
            {sections.map(section => (
              <button
                key={section}
                className={`w-full text-left px-4 py-2 rounded-lg transition-all ${currentSection === section
                    ? 'bg-indigo-700 text-white shadow-inner'
                    : 'text-indigo-200 hover:bg-indigo-700/50'
                  }`}
                onClick={() => setCurrentSection(section)}
              >
                {section === 'all' ? 'All Questions' : section}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 mt-4 border-t border-indigo-700">
          <div className="flex justify-between items-center mb-2">
            <span className="text-indigo-300">Progress</span>
            <span className="font-medium">{Math.round(progress)}%</span>
          </div>
          <div className="w-full bg-indigo-700 rounded-full h-2">
            <div
              className="h-2 rounded-full bg-gradient-to-r from-blue-400 to-cyan-300"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <div className="mt-3 text-sm text-indigo-300 flex justify-between">
            <span>{answeredQuestions} answered</span>
            <span>{totalQuestions - answeredQuestions} left</span>
          </div>
        </div>

        <div className="p-4 mt-auto">
          <div className="flex items-center justify-between text-sm bg-indigo-700/30 p-3 rounded-lg">
            <span className="text-indigo-200">Time Remaining</span>
            <div className={`font-medium flex items-center gap-1 ${isTimeCritical ? 'text-red-300 animate-pulse' : 'text-green-300'
              }`}>
              <FiClock className="w-4 h-4" />
              <span>{formatTime(timeLeft)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile sidebar overlay */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setMobileSidebarOpen(false)}></div>
      )}

      {/* Mobile sidebar */}
      <div className={`fixed top-0 left-0 h-full w-64 bg-gradient-to-b from-indigo-800 to-indigo-900 text-white shadow-xl z-50 transform transition-transform duration-300 ${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}>
        <div className="p-6 border-b border-indigo-700 flex justify-between items-center">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <FiBook className="w-5 h-5" />
            {title}
          </h2>
          <button
            className="p-2 text-indigo-200 hover:text-white"
            onClick={() => setMobileSidebarOpen(false)}
          >
            <FiX className="w-6 h-6" />
          </button>
        </div>

        <div className="p-4">
          <h3 className="font-medium text-indigo-300 mb-2">Sections</h3>
          <div className="space-y-1">
            {sections.map(section => (
              <button
                key={section}
                className={`w-full text-left px-4 py-2 rounded-lg transition-all ${currentSection === section
                    ? 'bg-indigo-700 text-white shadow-inner'
                    : 'text-indigo-200 hover:bg-indigo-700/50'
                  }`}
                onClick={() => {
                  setCurrentSection(section);
                  setMobileSidebarOpen(false);
                }}
              >
                {section === 'all' ? 'All Questions' : section}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 mt-4 border-t border-indigo-700">
          <div className="flex justify-between items-center mb-2">
            <span className="text-indigo-300">Progress</span>
            <span className="font-medium">{Math.round(progress)}%</span>
          </div>
          <div className="w-full bg-indigo-700 rounded-full h-2">
            <div
              className="h-2 rounded-full bg-gradient-to-r from-blue-400 to-cyan-300"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <div className="mt-3 text-sm text-indigo-300 flex justify-between">
            <span>{answeredQuestions} answered</span>
            <span>{totalQuestions - answeredQuestions} left</span>
          </div>
        </div>

        <div className="p-4 mt-auto">
          <div className="flex items-center justify-between text-sm bg-indigo-700/30 p-3 rounded-lg">
            <span className="text-indigo-200">Time Remaining</span>
            <div className={`font-medium flex items-center gap-1 ${isTimeCritical ? 'text-red-300 animate-pulse' : 'text-green-300'
              }`}>
              <FiClock className="w-4 h-4" />
              <span>{formatTime(timeLeft)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main content area with md:ml-64 */}
      <div className="flex-1 min-h-screen bg-gradient-to-br from-gray-50 to-indigo-50 py-4 px-2 sm:py-8 sm:px-4">
        <div className="max-w-4xl mx-auto">
          {/* Header - Mobile optimized */}
          <div className="bg-gradient-to-r from-indigo-600 to-blue-500 text-white rounded-2xl p-4 sm:p-6 mb-4 sm:mb-6 shadow-lg relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-700/20 to-blue-600/20"></div>
            <div className="relative z-10">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2 sm:gap-3">
                    <FiBook className="w-5 h-5 sm:w-6 sm:h-6" />
                    {title}
                  </h1>
                  <p className="opacity-90 mt-1 sm:mt-2 text-sm sm:text-base">Answer all questions before the time runs out</p>
                </div>

                <div className="flex flex-col items-start sm:items-end">
                  <div className={`flex items-center gap-2 px-3 py-1 sm:px-4 sm:py-2 rounded-full text-xs sm:text-sm font-medium ${isTimeCritical
                      ? 'bg-red-500/20 backdrop-blur-sm animate-pulse'
                      : 'bg-white/20 backdrop-blur-sm'
                    }`}>
                    <FiClock className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span>{formatTime(timeLeft)}</span>
                  </div>

                  {saveStatus && (
                    <div className="mt-2 text-xs sm:text-sm bg-white/10 backdrop-blur-sm px-2 py-1 rounded-full flex items-center gap-1 sm:gap-2">
                      {saveStatus === 'saving' ? (
                        <>
                          <div className="w-2 h-2 sm:w-3 sm:h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          Saving...
                        </>
                      ) : (
                        <>
                          <FiSave className="w-3 h-3 sm:w-4 sm:h-4" />
                          Saved
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Progress bar - Mobile optimized */}
              <div className="mt-4 sm:mt-6">
                <div className="flex justify-between items-center text-xs sm:text-sm mb-1 sm:mb-2">
                  <span>{answeredQuestions}/{totalQuestions} answered</span>
                  <span>{Math.round(progress)}% complete</span>
                </div>
                <div className="w-full bg-indigo-500/30 rounded-full h-2 sm:h-2.5">
                  <div
                    className="h-2 sm:h-2.5 rounded-full bg-gradient-to-r from-white to-indigo-200"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          {/* Questions List - Mobile optimized */}
          <div className="space-y-3 sm:space-y-5">
            {filteredQuestions.map((q, index) => (
              <div
                key={q.id}
                className="bg-white rounded-xl shadow-sm p-4 sm:p-6 border-l-4 border-indigo-500 hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:justify-between gap-2 sm:gap-3 mb-3 sm:mb-5">
                  <div className="flex gap-2">
                    <div className="bg-gradient-to-r from-indigo-500 to-blue-500 text-white w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm flex-shrink-0 mt-0.5">
                      {index + 1}
                    </div>
                    <div>
                      <h3 className="font-bold text-base sm:text-lg text-gray-800">
                        {q.question}
                      </h3>
                      {q.marks && (
                        <div className="mt-1 inline-block bg-indigo-100 text-indigo-700 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full text-xs sm:text-sm">
                          {q.marks} mark{q.marks > 1 ? 's' : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  {!answers[q.id]?.trim() ? (
                    <div className="flex items-center gap-1 text-xs sm:text-sm bg-red-100 text-red-700 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full self-start mt-1 sm:mt-0">
                      <FiAlertCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                      <span>Unanswered</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-xs sm:text-sm bg-green-100 text-green-700 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full self-start mt-1 sm:mt-0">
                      <FiCheckCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                      <span>Answered</span>
                    </div>
                  )}
                </div>

                {q.options && q.options.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                    {q.options.map((opt, i) => (
                      <label
                        key={i}
                        className={`p-3 sm:p-4 rounded-lg sm:rounded-xl border-2 cursor-pointer transition-all flex items-start ${answers[q.id] === opt
                            ? 'border-indigo-500 bg-indigo-50 shadow-sm'
                            : 'border-gray-200 hover:border-indigo-300 hover:bg-gray-50'
                          }`}
                      >
                        <div className="flex items-center h-5 mt-0.5">
                          <input
                            type="radio"
                            name={`question-${q.id}`}
                            value={opt}
                            checked={answers[q.id] === opt}
                            onChange={() => handleChange(q.id, opt)}
                            className="focus:ring-indigo-500 h-4 w-4 text-indigo-600 border-gray-300"
                            disabled={timeLeft <= 0 || submitting}
                          />
                        </div>
                        <span className="ml-3 text-sm sm:text-base text-gray-700">{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <div className="relative">
                    <textarea
                      placeholder="Type your answer here..."
                      value={answers[q.id] || ''}
                      onChange={e => handleChange(q.id, e.target.value)}
                      className="w-full px-3 py-2 sm:px-4 sm:py-3 border-2 border-gray-200 rounded-lg sm:rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all pr-10 text-sm sm:text-base"
                      rows={4}
                      disabled={timeLeft <= 0 || submitting}
                    />
                    <div className="absolute bottom-2 sm:bottom-3 right-2 sm:right-3 text-xs text-gray-400 bg-white/80 px-1 py-0.5 sm:px-2 sm:py-1 rounded">
                      {answers[q.id]?.length || 0} chars
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Sticky Submit Section - Mobile optimized */}
          <div className="sticky bottom-2 sm:bottom-4 mt-6 sm:mt-8 bg-white p-3 sm:p-4 rounded-xl shadow-lg border-t-4 border-indigo-500">
            {error && (
              <div className="mb-3 sm:mb-4 bg-red-50 border border-red-200 text-red-700 px-3 py-2 sm:px-4 sm:py-3 rounded-lg flex items-center gap-2 text-sm sm:text-base">
                <FiAlertCircle className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
                {error}
              </div>
            )}

            {autoSubmitted && (
              <div className="mb-3 sm:mb-4 bg-yellow-50 border border-yellow-200 text-yellow-700 px-3 py-2 sm:px-4 sm:py-3 rounded-lg flex items-center gap-2 text-sm sm:text-base">
                <FiClock className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
                Time's up! Test submitted automatically.
              </div>
            )}

            <button
              type="submit"
              onClick={handleSubmit}
              disabled={submitting || timeLeft <= 0}
              className={`w-full text-white px-4 py-3 sm:px-6 sm:py-4 rounded-lg sm:rounded-xl font-medium sm:font-semibold transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm sm:text-base ${isTimeCritical
                  ? 'bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600'
                  : 'bg-gradient-to-r from-indigo-600 to-blue-500 hover:from-indigo-700 hover:to-blue-600'
                }`}
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 sm:w-5 sm:h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Submitting...
                </>
              ) : (
                <>
                  <FiSend className="w-4 h-4 sm:w-5 sm:h-5" />
                  Submit Test
                </>
              )}
            </button>
          </div>
        </div>

        {/* Scroll to top button - Mobile only */}
        {showScrollTop && (
          <button
            onClick={scrollToTop}
            className="fixed bottom-16 right-4 sm:hidden w-12 h-12 rounded-full bg-gradient-to-r from-indigo-600 to-blue-500 text-white shadow-lg flex items-center justify-center"
            aria-label="Scroll to top"
          >
            <FiChevronUp className="w-6 h-6" />
          </button>
        )}

        {/* Floating progress indicator - Mobile only */}
        <div className="fixed bottom-16 left-4 sm:hidden w-12 h-12 rounded-full bg-gradient-to-r from-indigo-600 to-blue-500 text-white shadow-lg flex items-center justify-center text-xs font-bold">
          {Math.round(progress)}%
        </div>
      </div>
    </div>
  );
}